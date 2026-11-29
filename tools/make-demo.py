"""Render docs/demo.gif: the card with a marker sweeping 08:00 -> 19:00.

The layout uses the real card metrics (212x44, 8px bar, 12px marker) scaled by S, and is
drawn at Kx then downsampled so every edge — including the gear — is antialiased.

Run with the bundled runtime:
    python tools/make-demo.py
"""

import math

from PIL import Image, ImageDraw, ImageFont

S = 1.4
K = 4
W, H = 420, 200
CW, CH = W * K, H * K

CARD_X, CARD_Y = round(30 * K), round(64 * K)
CARD_W, CARD_H = round(212 * S * K), round(44 * S * K)

BAR_X0 = CARD_X + round(10 * S * K)
BAR_X1 = CARD_X + CARD_W - round(10 * S * K)
BAR_Y = CARD_Y + round((4 + 18 + 3 + 2) * S * K)
BAR_H = round(8 * S * K)

TEXT_BASE = CARD_Y + round((4 + 13) * S * K)
TEXT_CENTER = CARD_X + CARD_W // 2

INK = (17, 24, 39)
MUTED = (107, 114, 128)
SOFT = (55, 65, 81)
IDLE = (134, 217, 140)
PEAK = (255, 154, 122)
GEAR = (120, 128, 140)

PEAK_WINDOWS = ((9 * 60, 12 * 60), (14 * 60, 18 * 60))

FONT_PATH = "C:/Windows/Fonts/msyh.ttc"
f_body = ImageFont.truetype(FONT_PATH, round(16 * K))
f_small = ImageFont.truetype(FONT_PATH, round(13 * K))


def blend(color, alpha, background=(255, 255, 255)):
    return tuple(round(background[i] * (1 - alpha) + color[i] * alpha) for i in range(3))


SEGMENT_IDLE = blend(INK, 0.2)
SEGMENT_PEAK = blend(INK, 0.38)


def x_of(minute):
    return BAR_X0 + minute / 1440 * (BAR_X1 - BAR_X0)


def in_peak(minute):
    return any(start <= minute < end for start, end in PEAK_WINDOWS)


def segments():
    edges = []
    cursor = 0
    for start, end in PEAK_WINDOWS:
        if start > cursor:
            edges.append((cursor, start, SEGMENT_IDLE))
        edges.append((start, end, SEGMENT_PEAK))
        cursor = end
    if cursor < 1440:
        edges.append((cursor, 1440, SEGMENT_IDLE))
    return edges


def clock(minute):
    return f"{minute // 60:02d}:{minute % 60:02d}"


def draw_gear(draw, cx, cy, outer):
    """Same six-tooth cog as the client icon: rounded outline plus a hub."""
    root = outer * 0.75
    step = math.tau / 6
    half = 0.4
    points = []
    for index in range(6):
        angle = index * step - math.pi / 2
        for radius, offset in ((root, -half), (outer, -half * 0.55), (outer, half * 0.55), (root, half)):
            a = angle + offset
            points.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    width = max(2, round(1.3 * S * K))
    draw.line(points + [points[0]], fill=GEAR, width=width, joint="curve")
    hub = outer * 0.26
    draw.ellipse((cx - hub, cy - hub, cx + hub, cy + hub), outline=GEAR, width=width)


def draw_frame(minute):
    image = Image.new("RGB", (CW, CH), (246, 247, 249))
    draw = ImageDraw.Draw(image)

    draw.text((30 * K, 22 * K), "dsh-balance-hours", font=f_body, fill=INK)
    draw.text((30 * K, 44 * K), "圆环随时间移动，进入 / 离开高峰自动换色", font=f_small, fill=MUTED)

    draw.rounded_rectangle(
        (CARD_X, CARD_Y, CARD_X + CARD_W, CARD_Y + CARD_H),
        radius=round(10 * S * K),
        fill=(255, 255, 255),
        outline=(229, 231, 235),
        width=max(1, round(S * K)),
    )

    label = "余额："
    amount = "123.45 元"
    total = f_body.getlength(label) + f_body.getlength(amount)
    start_x = TEXT_CENTER - total / 2
    draw.text((start_x, TEXT_BASE), label, font=f_body, fill=MUTED, anchor="ls")
    draw.text((start_x + f_body.getlength(label), TEXT_BASE), amount, font=f_body, fill=INK, anchor="ls")

    draw_gear(draw, CARD_X + CARD_W - round(16 * S * K), CARD_Y + round(13 * S * K), round(6.4 * S * K))

    for start, end, color in segments():
        draw.rounded_rectangle(
            (x_of(start), BAR_Y, x_of(end), BAR_Y + BAR_H),
            radius=round(1.2 * S * K),
            fill=color,
        )

    cx = x_of(minute)
    cy = BAR_Y + BAR_H / 2
    r = 6 * S * K
    color = PEAK if in_peak(minute) else IDLE
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color, outline=(255, 255, 255), width=max(2, round(1.5 * S * K)))
    draw.ellipse((cx - r / 3, cy - r / 3, cx + r / 3, cy + r / 3), fill=(255, 255, 255))

    phase = "高峰时段" if in_peak(minute) else "空闲时段"
    draw.text((30 * K, 156 * K), f"现在 {clock(minute)}  ·  {phase}", font=f_body, fill=SOFT)

    return image.resize((W, H), Image.LANCZOS)


def main():
    frames = []
    start, end, steps = 8 * 60, 19 * 60, 24
    for index in range(steps):
        minute = start + round((end - start) * index / (steps - 1))
        frames.append(draw_frame(minute))
    frames[0].save(
        "docs/demo.gif",
        save_all=True,
        append_images=frames[1:],
        duration=110,
        loop=0,
        optimize=True,
    )
    print(f"wrote docs/demo.gif with {len(frames)} frames")


if __name__ == "__main__":
    main()
