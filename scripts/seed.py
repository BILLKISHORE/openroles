"""Seed the database with 3 fictional companies and 8 roles each.

Usage, from the repo root:  pnpm db:seed
It runs inside apps/api's environment and is safe to run again.
"""

import asyncio
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "apps" / "api"))

from app.careers.seeding import seed  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.db.session import get_engine, get_session_factory  # noqa: E402

logger = logging.getLogger("seed")


async def main() -> None:
    settings = get_settings()
    async with get_session_factory()() as session:
        counts = await seed(session, settings.company_origins)
        await session.commit()
    await get_engine().dispose()
    logger.info("Seeded %(companies)d companies and %(roles)d roles.", counts)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    asyncio.run(main())
