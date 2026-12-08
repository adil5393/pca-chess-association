"""Staff permissions on users, and an app_settings table (player cap per school)

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-08 20:10:00

Adds:
- users.permissions  VARCHAR(200) NOT NULL DEFAULT ''   (existing rows get '')
- app_settings       (key PK, value, updated_at, updated_by_id -> users.id ON DELETE SET NULL)
No data is changed; with no app_settings row the cap still comes from MAX_PLAYERS_PER_SCHOOL.
"""
from alembic import op
import sqlalchemy as sa


revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('permissions', sa.String(length=200), server_default='', nullable=False))
    op.create_table('app_settings',
    sa.Column('key', sa.String(length=50), nullable=False),
    sa.Column('value', sa.Text(), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_by_id', sa.Integer(), nullable=True),
    sa.ForeignKeyConstraint(['updated_by_id'], ['users.id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('key')
    )


def downgrade() -> None:
    op.drop_table('app_settings')
    op.drop_column('users', 'permissions')
