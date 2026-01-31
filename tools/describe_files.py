"""
describe_files.py

Scan the workspace and produce a human-readable description of each source file.
Usage:
  python tools\describe_files.py            # prints descriptions to stdout
  python tools\describe_files.py --json out.json  # writes JSON output

The script uses simple heuristics (file extension, filepath patterns, and
small content probes) to infer the purpose of each file. It is intended as a
convenience for documentation and onboarding — not a perfect classifier.
"""
from __future__ import annotations
import os
import sys
import json
from pathlib import Path
from typing import List, Dict

ROOT = Path(__file__).resolve().parents[1]  # workspace root (d:\.venv)

EXT_WHITELIST = {'.py', '.js', '.jsx', '.ts', '.tsx', '.json', '.md', '.html', '.css', '.scss'}

PROBE_LINES = 80


def read_head(path: Path, n: int = PROBE_LINES) -> str:
    try:
        with path.open('r', encoding='utf-8') as fh:
            lines = []
            for _ in range(n):
                line = fh.readline()
                if not line:
                    break
                lines.append(line)
            return ''.join(lines)
    except Exception:
        return ''


def infer_description(path: Path, head: str) -> str:
    name = path.name.lower()
    rel = str(path.relative_to(ROOT)).replace('\\', '/')

    # Specific filename checks
    if name == 'package.json':
        return 'npm / Next.js frontend manifest (dependencies, scripts)'
    if name in ('requirements.txt', 'pyproject.toml'):
        return 'Python dependency manifest'
    if name in ('readme.md', 'readme.rst'):
        return 'Project README / documentation'
    if 'next.config.js' in name:
        return 'Next.js configuration (image hosts, turbowrap settings)'
    if 'run.py' in name or 'app.py' in name:
        return 'App bootstrap / entrypoint for the backend (starts Flask)'

    # Path-based rules
    if '/frontend/' in rel or '/pages/' in rel or rel.startswith('frontend/'):
        if '/pages/' in rel or rel.endswith('.jsx') or rel.endswith('.js'):
            return 'Next.js frontend page or component'
        return 'Frontend asset or helper (Next.js app)'

    if '/backend/' in rel or rel.startswith('backend/') or '/app/' in rel:
        if 'models' in rel or 'models.py' in name:
            return 'SQLAlchemy models (DB table definitions)'
        if 'routes' in rel or 'contact_routes' in name or 'auth' in name:
            return 'Flask route / API endpoint implementation'
        if name.endswith('.py'):
            return 'Backend Python module'

    # Content-based heuristics
    if 'flask' in head.lower() or 'flask_' in head.lower():
        return 'Flask backend module (routes, app factory, or utilities)'
    if 'next' in head.lower() or "next-auth" in head.lower() or 'react' in head.lower():
        return 'Next.js / React frontend file'
    if 'sqlalchemy' in head.lower() or 'db.session' in head:
        return 'Database model or DB-access code (SQLAlchemy)'
    if 'create_app' in head or 'init_app' in head:
        return 'Application factory or initialization code'
    if head.strip().startswith('{') and path.suffix == '.json':
        return 'JSON config/manifest file'
    if path.suffix in ('.md', '.rst'):
        return 'Markdown / documentation file'

    # Default fallback
    if path.suffix in EXT_WHITELIST:
        return f'Source file ({path.suffix})'
    return 'Binary or unrecognized file'


def collect_files(root: Path) -> List[Path]:
    out = []
    for p in root.rglob('*'):
        if p.is_file():
            if p.suffix.lower() in EXT_WHITELIST:
                out.append(p)
    return sorted(out)


def describe_all(root: Path) -> List[Dict]:
    files = collect_files(root)
    descriptions = []
    for f in files:
        head = read_head(f)
        desc = infer_description(f, head)
        descriptions.append({
            'path': str(f.relative_to(root)).replace('\\', '/'),
            'name': f.name,
            'description': desc,
            'preview': (head.strip().splitlines()[:10]) if head else []
        })
    return descriptions


def main(argv: List[str]):
    out_json = None
    if len(argv) > 1 and argv[1] in ('--json', '-j'):
        if len(argv) < 3:
            print('Usage: describe_files.py --json out.json')
            return 2
        out_json = Path(argv[2])

    items = describe_all(ROOT)

    if out_json:
        try:
            with out_json.open('w', encoding='utf-8') as fh:
                json.dump(items, fh, indent=2, ensure_ascii=False)
            print(f'Wrote {len(items)} descriptions to {out_json}')
            return 0
        except Exception as e:
            print('Failed to write JSON:', e)
            return 1

    # Print a concise human-friendly list
    for it in items:
        print(f"- {it['path']}: {it['description']}")
        if it['preview']:
            for line in it['preview']:
                print('    ', line[:200])
            print()

    print(f'Found {len(items)} files under {ROOT}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv))
