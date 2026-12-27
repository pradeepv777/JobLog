"""Add optional job_url, location, applied_date, and notes to applications

Revision ID: e3f4a5b6c7d8
Revises: d2e3f4a5b6c7
Create Date: 2026-12-27 11:50:00.000000
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "e3f4a5b6c7d8"
down_revision: Union[str, Sequence[str], None] = "d2e3f4a5b6c7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("applications", sa.Column("job_url", sa.String(length=500), nullable=True))
    op.add_column("applications", sa.Column("location", sa.String(length=120), nullable=True))
    op.add_column("applications", sa.Column("applied_date", sa.Date(), nullable=True))
    op.add_column("applications", sa.Column("notes", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("applications", "notes")
    op.drop_column("applications", "applied_date")
    op.drop_column("applications", "location")
    op.drop_column("applications", "job_url")
