#!/usr/bin/env python3
"""
Hosted SENTINEL MCP Server.

This exposes the existing SENTINEL MCP tools over Streamable HTTP at /mcp for
platforms that require a reachable HTTPS endpoint instead of stdio.
"""

from __future__ import annotations

import contextlib
import os
from collections.abc import AsyncIterator

from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse, PlainTextResponse, Response
from starlette.routing import Mount, Route
from starlette.types import Receive, Scope, Send

from src.sentinel_ollama_server import BACKEND, OLLAMA_BASE, server


API_KEY = os.environ.get("SENTINEL_API_KEY", "")
API_KEY_HEADER = os.environ.get("SENTINEL_API_KEY_HEADER", "X-API-Key")

session_manager = StreamableHTTPSessionManager(
    app=server,
    json_response=False,
    stateless=True,
)


def _unauthorized() -> JSONResponse:
    return JSONResponse(
        {"error": "Unauthorized", "detail": f"Missing or invalid {API_KEY_HEADER} header."},
        status_code=401,
    )


async def health(_: Request) -> JSONResponse:
    return JSONResponse(
        {
            "status": "ok",
            "service": "sentinel-mcp",
            "transport": "streamable-http",
            "mcp_path": "/mcp",
            "backend": BACKEND,
            "ollama_host": OLLAMA_BASE,
            "api_key_required": bool(API_KEY),
            "api_key_header": API_KEY_HEADER,
        }
    )


async def root(_: Request) -> JSONResponse:
    return JSONResponse(
        {
            "name": "SENTINEL - Clinical Deterioration Intelligence",
            "mcp_endpoint": "/mcp",
            "health": "/health",
        }
    )


class AuthenticatedMCPApp:
    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await session_manager.handle_request(scope, receive, send)
            return

        request = Request(scope, receive)
        if request.method == "OPTIONS":
            response = Response(status_code=204)
            await response(scope, receive, send)
            return

        if API_KEY and request.headers.get(API_KEY_HEADER) != API_KEY:
            response = _unauthorized()
            await response(scope, receive, send)
            return

        await session_manager.handle_request(scope, receive, send)


@contextlib.asynccontextmanager
async def lifespan(_: Starlette) -> AsyncIterator[None]:
    async with session_manager.run():
        yield


app = Starlette(
    debug=os.environ.get("SENTINEL_DEBUG", "").lower() == "true",
    routes=[
        Route("/", root, methods=["GET"]),
        Route("/health", health, methods=["GET"]),
        Mount("/mcp", app=AuthenticatedMCPApp()),
    ],
    lifespan=lifespan,
)


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("src.sentinel_http_server:app", host="0.0.0.0", port=port)
