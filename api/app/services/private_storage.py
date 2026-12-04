"""Private local file storage with opaque keys and rollback-friendly staging."""

from __future__ import annotations

import os
import re
import tempfile
import uuid
from pathlib import Path

_KEY_PATTERN = re.compile(r"^[a-f0-9]{32}\.(?:png|pdf|jpg|jpeg|webp)$")


class PrivateFileStorage:
    """MVP filesystem adapter. Keys are generated here and never contain user filenames."""

    def __init__(self, root: str | Path) -> None:
        self.root = Path(root).expanduser().resolve()
        repository_root = Path(__file__).resolve().parents[3]
        public_root = (repository_root / "web" / "public").resolve()
        if self.root == public_root or public_root in self.root.parents:
            raise ValueError("Private uploads cannot be stored inside the public web root")
        self.staging = self.root / ".staging"
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.staging.mkdir(mode=0o700, parents=True, exist_ok=True)
        try:
            self.root.chmod(0o700)
            self.staging.chmod(0o700)
        except OSError:
            # chmod is best-effort on filesystems that do not expose POSIX modes.
            pass

    def new_stage_path(self, suffix: str = ".tmp") -> Path:
        fd, name = tempfile.mkstemp(prefix="stage-", suffix=suffix, dir=self.staging)
        os.close(fd)
        return Path(name)

    @staticmethod
    def new_key(suffix: str) -> str:
        if suffix not in {".png", ".pdf", ".jpg", ".jpeg", ".webp"}:
            raise ValueError("Unsupported private-storage suffix")
        return f"{uuid.uuid4().hex}{suffix}"

    def path_for_key(self, key: str) -> Path:
        if not _KEY_PATTERN.fullmatch(key):
            raise ValueError("Invalid private storage key")
        path = (self.root / key).resolve()
        if path.parent != self.root:
            raise ValueError("Private storage key escaped storage root")
        return path

    def promote(self, staged_path: Path, key: str) -> Path:
        staged = staged_path.resolve()
        if staged.parent != self.staging:
            raise ValueError("Staged file is outside the private staging directory")
        destination = self.path_for_key(key)
        os.replace(staged, destination)
        try:
            destination.chmod(0o600)
        except OSError:
            pass
        return destination

    def remove_stage(self, staged_path: Path) -> None:
        try:
            staged = staged_path.resolve()
            if staged.parent == self.staging:
                staged.unlink(missing_ok=True)
        except OSError:
            pass

    def remove_key(self, key: str) -> None:
        try:
            self.path_for_key(key).unlink(missing_ok=True)
        except (OSError, ValueError):
            pass
