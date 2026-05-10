#!/usr/bin/env python3
"""Smoke test the hosted Streamable HTTP MCP endpoint."""

from __future__ import annotations

import asyncio
import os

from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client


async def main() -> None:
    url = os.environ.get("SENTINEL_MCP_URL", "http://127.0.0.1:8000/mcp")
    api_key = os.environ.get("SENTINEL_API_KEY", "")
    header_name = os.environ.get("SENTINEL_API_KEY_HEADER", "X-API-Key")
    headers = {header_name: api_key} if api_key else None

    async with streamablehttp_client(url, headers=headers) as (read, write, _):
        async with ClientSession(read, write) as session:
            await session.initialize()
            tools = await session.list_tools()
            names = [tool.name for tool in tools.tools]
            print("Discovered tools:")
            for name in names:
                print(f"  - {name}")

            expected = {
                "assess_deterioration_risk",
                "analyze_vital_trends",
                "generate_clinical_alert",
                "suggest_intervention_pathway",
                "create_handoff_brief",
                "screen_medication_conflicts",
            }
            missing = sorted(expected.difference(names))
            if missing:
                raise SystemExit(f"Missing tools: {', '.join(missing)}")


if __name__ == "__main__":
    asyncio.run(main())
