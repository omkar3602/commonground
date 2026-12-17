"""Social links and profile photos."""
import io
import re

from PIL import Image, ImageOps

HANDLE = {
    "instagram": r"[A-Za-z0-9._]{1,30}", "linkedin": r"[\w%-]{3,100}", "x": r"[A-Za-z0-9_]{1,15}", "github": r"[A-Za-z0-9-]{1,39}",
    "tiktok": r"[A-Za-z0-9._]{2,24}", "youtube": r"[\w.-]{3,30}",
}
HOSTS = {"instagram": ("instagram.com",), "linkedin": ("linkedin.com",), "x": ("x.com", "twitter.com"), "github": ("github.com",),
         "tiktok": ("tiktok.com",), "youtube": ("youtube.com",)}
WEBSITE = r"https?://[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:\d+)?(/[^\s<>\"']*)?"

Image.MAX_IMAGE_PIXELS = 50_000_000


def clean_links(links: dict[str, str]) -> dict[str, str]:
    """Accepts a username, @username or a pasted profile address. Stores just the username, so a link can only go to that site."""
    out = {}
    for kind, text in links.items():
        text = text.strip()
        if not text:
            continue
        if kind == "website":
            text = text if re.match(r"https?://", text, re.I) else "https://" + text
            if len(text) > 200 or not re.fullmatch(WEBSITE, text, re.I):
                raise ValueError("That website address doesn’t look right")
        elif kind in HANDLE:
            if "/" in text:
                m = re.fullmatch(r"(?:https?://)?(?:[\w-]+\.)?([\w-]+\.com)/(?:in/)?@?([^/?#]+)/?(?:[?#].*)?", text, re.I)
                if not m or m[1].lower() not in HOSTS[kind]:
                    raise ValueError(f"That isn’t a profile address on {kind.capitalize()}")
                text = m[2]
            text = text.removeprefix("@")
            if not re.fullmatch(HANDLE[kind], text):
                raise ValueError(f"That {kind.capitalize()} username doesn’t look right")
        else:
            raise ValueError("Unknown kind of link")
        out[kind] = text
    return out


def clean_photo(data: bytes) -> bytes:
    """A 640 px square JPEG. Re-encoding drops everything else in the file, including where the picture was taken."""
    try:
        img = Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"])
        img = ImageOps.fit(ImageOps.exif_transpose(img).convert("RGB"), (640, 640))
    except Exception as e:
        raise ValueError("That file isn’t a photo we can read") from e
    out = io.BytesIO()
    img.save(out, "JPEG", quality=82)
    return out.getvalue()
