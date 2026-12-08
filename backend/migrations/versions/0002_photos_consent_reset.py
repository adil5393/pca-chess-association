"""School code, principal phone, player photo and consent, password reset tokens

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-08 15:21:01.486031
"""
from alembic import op
import sqlalchemy as sa


revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('password_reset_tokens',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('used_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('token_hash')
    )
    op.create_index(op.f('ix_password_reset_tokens_user_id'), 'password_reset_tokens', ['user_id'], unique=False)
    op.add_column('schools', sa.Column('code', sa.String(length=20), nullable=True))
    op.add_column('schools', sa.Column('principal_phone', sa.String(length=20), nullable=True))
    op.create_unique_constraint('uq_schools_code', 'schools', ['code'])
    op.add_column('students', sa.Column('photo_filename', sa.String(length=80), nullable=True))
    op.add_column('students', sa.Column('consent_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('students', 'consent_at')
    op.drop_column('students', 'photo_filename')
    op.drop_constraint('uq_schools_code', 'schools', type_='unique')
    op.drop_column('schools', 'principal_phone')
    op.drop_column('schools', 'code')
    op.drop_index(op.f('ix_password_reset_tokens_user_id'), table_name='password_reset_tokens')
    op.drop_table('password_reset_tokens')
