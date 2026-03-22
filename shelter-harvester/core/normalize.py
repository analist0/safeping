"""
Address and string normalization helpers.
Used by collectors before handing data to deduplication.
"""

import re
from typing import Optional

# Hebrew street type prefixes (expand as needed)
_STREET_PREFIXES = ("רח'", "רח׳", "רחוב", "שד'", "שד׳", "שדרות", "כיכר", "מעלה", "סמטה")

def normalize_address(addr: Optional[str]) -> Optional[str]:
    """
    Lowercase + strip + collapse whitespace + remove common noise.
    Keeps Hebrew; does not transliterate.
    """
    if not addr:
        return None
    s = addr.strip()
    # Collapse internal whitespace
    s = re.sub(r"\s+", " ", s)
    # Remove trailing punctuation
    s = s.rstrip(".,;")
    # Normalize apostrophes
    s = s.replace("'", "׳").replace("'", "׳")
    return s


def normalize_city(city: Optional[str]) -> str:
    """Return canonical city name or empty string."""
    if not city:
        return ""
    s = city.strip()
    # Common aliases
    aliases: dict[str, str] = {
        "ת\"א": "תל אביב",
        "תל-אביב": "תל אביב",
        "תל אביב-יפו": "תל אביב",
        "tel aviv": "תל אביב",
        "haifa": "חיפה",
        "jerusalem": "ירושלים",
        "ירושלים": "ירושלים",
    }
    return aliases.get(s.lower(), s)


def extract_capacity(raw: Optional[str]) -> Optional[int]:
    """Parse capacity from strings like '50 איש' or '50'."""
    if not raw:
        return None
    m = re.search(r"\d+", str(raw))
    return int(m.group()) if m else None


def parse_bool(val: object) -> Optional[bool]:
    """Convert various truthy representations to bool."""
    if val is None:
        return None
    if isinstance(val, bool):
        return val
    s = str(val).strip().lower()
    if s in ("1", "true", "yes", "כן", "y"):
        return True
    if s in ("0", "false", "no", "לא", "n"):
        return False
    return None
