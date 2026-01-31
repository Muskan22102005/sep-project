"""add access column to users

Revision ID: add_access_to_users
Revises: add_avatar_url_to_users
Create Date: 2025-11-15
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'add_access_to_users'
down_revision = 'add_avatar_url_to_users'
branch_labels = None
depends_on = None

def upgrade():
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('access', sa.Boolean(), nullable=False, server_default='true'))


def downgrade():
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('access')
