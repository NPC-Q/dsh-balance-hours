"""Render docs/demo.gif: the card with a marker sweeping 08:00 -> 19:00.

Geometry is the real card layout (212x44, 8px bar, 12px marker) scaled by S so the
GIF stays readable; proportions are unchanged.

Run with the bundled runtime:
    python tools/make-demo.py
"""

from PIL import Image, ImageDraw, ImageFont
import math

S = 1.4

W, H = 420, 200
BG = (246, 247, 249)

CARD_X, CARD_Y = 30, 64
CARD_W, CARD_H = round(212 * S), round(44 * S)

BAR_X0 = CARD_X + round(10 * S)
BAR_X1 = CARD_X + CARD_W - round(10 * S)
BAR_Y = CARD_Y + round((4 + 18 + 3 + 2) * S)
BAR_H = max(6, round(8 * S))

TEXT_BASE = CARD_Y + round((4 + 13) * S)
TEXT_CENTER = CARD_X + CARD_W // 2

INK = (17, 24, 39)
MUTED = (107, 114, 128)
SOFT = (55, 65, 81)
IDLE = (134, 217, 140)
PEAK = (255, 154, 122)

PEAK_WINDOWS = ((9 * 60, 12 * 60), (14 * 60, 18 * 60))

FONT_PATH = "C:/Windows/Fonts/msyh.ttc"
f_body = ImageFont.truetype(FONT_PATH, 16)
f_body_b = ImageFont.truetype(FONT_PATH, 16)
f_small = ImageFont.truetype(FONT_PATH, 13)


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


def draw_gear(draw, cx, cy, outer=9.0, teeth=6):
    """Six-tooth cog outline, matching the icon the client renders."""
    root = outer * 0.75
    step = math.tau / teeth
    half = 0.4
    points = []
    for index in range(teeth):
        angle = index * step - math.pi / 2
        for radius, offset in ((root, -half), (outer, -half * 0.55), (outer, half * 0.55), (root, half)):
            a = angle + offset
            points.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    grey = (120, 128, 140)
    draw.line(points + [points[0]], fill=grey, width=2, joint="curve")
    hub = outer * 0.27
    draw.ellipse((cx - hub, cy - hub, cx + hub, cy + hub), outline=grey, width=2)


def draw_frame(minute):
    image = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(image)

    draw.text((30, 22), "dsh-balance-hours", font=f_body_b, fill=INK)
    draw.text((30, 44), "圆环随时间移动，进入 / 离开高峰自动换色", font=f_small, fill=MUTED)

    draw.rounded_rectangle(
        (CARD_X, CARD_Y, CARD_X + CARD_W, CARD_Y + CARD_H),
        radius=round(10 * S),
        fill=(255, 255, 255),
        outline=(229, 231, 235),
        width=1,
    )

    label = "余额："
    amount = "123.45 元"
    total = f_body.getlength(label) + f_body_b.getlength(amount)
    start_x = TEXT_CENTER - total / 2
    draw.text((start_x, TEXT_BASE), label, font=f_body, fill=MUTED, anchor="ls")
    draw.text((start_x + f_body.getlength(label), TEXT_BASE), amount, font=f_body_b, fill=INK, anchor="ls")

    draw_gear(draw, CARD_X + CARD_W - 15, CARD_Y + round(13 * S))

    for start, end, color in segments():
        draw.rounded_rectangle((x_of(start), BAR_Y, x_of(end), BAR_Y + BAR_H), radius=2, fill=color)

    cx = x_of(minute)
    cy = BAR_Y + BAR_H / 2
    r = 6 * S
    color = PEAK if in_peak(minute) else IDLE
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color, outline=(255, 255, 255), width=2)
    draw.ellipse((cx - r / 3, cy - r / 3, cx + r / 3, cy + r / 3), fill=(255, 255, 255))

    phase = "高峰时段" if in_peak(minute) else "空闲时段"
    draw.text((30, 156), f"现在 {clock(minute)}  ·  {phase}", font=f_body, fill=SOFT)

    return image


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
