"""add avatar_url column to users

Revision ID: add_avatar_url_to_users
Revises: f1e4588c3446
Create Date: 2025-11-02
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'add_avatar_url_to_users'
down_revision = 'f1e4588c3446'
branch_labels = None
depends_on = None

def upgrade():
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('avatar_url', sa.String(length=255), nullable=True))


def downgrade():
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('avatar_url')
