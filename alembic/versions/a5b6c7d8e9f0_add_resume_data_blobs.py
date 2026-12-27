"""Add resume_data bytea columns to users and applications

Revision ID: a5b6c7d8e9f0
Revises: f4a5b6c7d8e9
Create Date: 2026-12-27 12:35:00.000000
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "a5b6c7d8e9f0"
down_revision: Union[str, Sequence[str], None] = "f4a5b6c7d8e9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("resume_data", sa.LargeBinary(), nullable=True))
    op.add_column("applications", sa.Column("resume_data", sa.LargeBinary(), nullable=True))


def downgrade() -> None:
    op.drop_column("applications", "resume_data")
    op.drop_column("users", "resume_data")
