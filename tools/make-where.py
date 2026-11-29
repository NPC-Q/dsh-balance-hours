"""Render docs/where.png: the whole client window with the card highlighted.

Drawn at Kx then downsampled, so text and the gear icon stay smooth.

Run with the bundled runtime:
    python tools/make-where.py
"""

import math

from PIL import Image, ImageDraw, ImageFont

S = 1.5
K = 3
BASE_W, BASE_H = 1000, 578
W, H = round(BASE_W * S), round(BASE_H * S)
CW, CH = W * K, H * K

FONT = "C:/Windows/Fonts/msyh.ttc"
f_title = ImageFont.truetype(FONT, round(13 * S * K))
f_body = ImageFont.truetype(FONT, round(12 * S * K))
f_small = ImageFont.truetype(FONT, round(11 * S * K))

BLUE = (47, 111, 235)
INK = (17, 24, 39)
MUTED = (107, 114, 128)
SOFT = (51, 65, 85)
GRAY = (120, 128, 140)


def u(value):
    """Base unit -> device pixels."""
    return round(value * S * K)


def blend(color, alpha, background=(255, 255, 255)):
    return tuple(round(background[i] * (1 - alpha) + color[i] * alpha) for i in range(3))


def dashed(draw, box, color, width, dash, gap):
    x0, y0, x1, y1 = box
    for x in range(x0, x1, dash + gap):
        draw.line((x, y0, min(x + dash, x1), y0), fill=color, width=width)
        draw.line((x, y1, min(x + dash, x1), y1), fill=color, width=width)
    for y in range(y0, y1, dash + gap):
        draw.line((x0, y, x0, min(y + dash, y1)), fill=color, width=width)
        draw.line((x1, y, x1, min(y + dash, y1)), fill=color, width=width)


def draw_gear(draw, cx, cy, outer):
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
    draw.line(points + [points[0]], fill=GRAY, width=width, joint="curve")
    hub = outer * 0.26
    draw.ellipse((cx - hub, cy - hub, cx + hub, cy + hub), outline=GRAY, width=width)


def build():
    image = Image.new("RGB", (CW, CH), (244, 246, 249))
    draw = ImageDraw.Draw(image)

    # window shell
    draw.rounded_rectangle(
        (u(24), u(24), u(976), u(536)),
        radius=u(10),
        fill=(255, 255, 255),
        outline=(229, 231, 235),
        width=u(1.5),
    )

    layer = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # sidebar
    d.rectangle((u(24), u(24), u(260), u(536)), fill=(238, 241, 245))
    d.text((u(40), u(52)), "DeepSeek Harness", font=f_small, fill=MUTED)
    d.rounded_rectangle((u(40), u(72), u(244), u(100)), radius=u(8), fill=(226, 232, 240))
    d.text((u(56), u(80)), "+ 新建会话", font=f_small, fill=(100, 116, 139))
    for index in range(5):
        top = u(116 + index * 32)
        d.rounded_rectangle((u(40), top, u(244), top + u(24)), radius=u(6), fill=(230, 235, 242))

    # card: real 212x44 metrics
    d.rounded_rectangle(
        (u(36), u(430), u(248), u(474)),
        radius=u(8),
        fill=(255, 255, 255),
        outline=(203, 213, 225),
        width=u(1.2),
    )
    label, amount = "余额：", "123.45 元"
    total = f_small.getlength(label) + f_small.getlength(amount)
    start = u(142) - total / 2
    d.text((start, u(441)), label, font=f_small, fill=MUTED)
    d.text((start + f_small.getlength(label), u(441)), amount, font=f_small, fill=INK)
    draw_gear(d, u(236), u(443), u(6.4))

    bar_y = u(457)
    bar_h = u(8)
    edges = ((0, 540, 0.2), (540, 720, 0.38), (720, 840, 0.2), (840, 1080, 0.38), (1080, 1440, 0.2))
    for start_m, end_m, alpha in edges:
        x0 = u(44) + start_m / 1440 * u(196)
        x1 = u(44) + end_m / 1440 * u(196)
        d.rounded_rectangle((x0, bar_y, x1, bar_y + bar_h), radius=u(1.2), fill=blend(INK, alpha))

    dot_x = u(44) + 1122 / 1440 * u(196)
    cy = bar_y + bar_h / 2
    d.ellipse((dot_x - u(6), cy - u(6), dot_x + u(6), cy + u(6)), fill=(134, 217, 140), outline=(255, 255, 255), width=u(1.5))
    d.ellipse((dot_x - u(2), cy - u(2), dot_x + u(2), cy + u(2)), fill=(255, 255, 255))

    # settings entry under the card
    d.rounded_rectangle((u(36), u(482), u(248), u(508)), radius=u(6), fill=(226, 232, 240))
    d.text((u(48), u(489)), "设置", font=f_small, fill=(100, 116, 139))

    # main area
    d.rectangle((u(260), u(24), u(976), u(536)), fill=(255, 255, 255))
    d.line((u(260), u(72), u(976), u(72)), fill=(238, 240, 243), width=u(1.5))
    d.rounded_rectangle((u(284), u(42), u(464), u(56)), radius=u(4), fill=(229, 231, 235))
    d.rounded_rectangle((u(300), u(104), u(780), u(144)), radius=u(8), fill=(241, 245, 249))
    for top, width in ((160, 320), (184, 400), (296, 320), (320, 360)):
        d.rounded_rectangle((u(300), u(top), u(300 + width), u(top + 16)), radius=u(4), fill=(233, 237, 243))
    d.rounded_rectangle((u(480), u(220), u(900), u(276)), radius=u(8), fill=(232, 240, 254))

    mask = Image.new("L", (CW, CH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((u(24), u(24), u(976), u(536)), radius=u(10), fill=255)
    image.paste(layer, (0, 0), mask)
    draw = ImageDraw.Draw(image)

    # highlight + callout
    dashed(draw, (u(30), u(424), u(254), u(480)), BLUE, u(1.2), u(7), u(5))
    draw.line((u(330), u(432), u(262), u(452)), fill=BLUE, width=u(1.2))
    draw.polygon([(u(262), u(452)), (u(276), u(443)), (u(271), u(458))], fill=BLUE)

    draw.rounded_rectangle(
        (u(330), u(356), u(900), u(492)),
        radius=u(10),
        fill=(239, 246, 255),
        outline=(191, 219, 254),
        width=u(1.2),
    )
    draw.text((u(348), u(372)), "余额与计价时段卡片在这里", font=f_title, fill=(29, 78, 216))
    lines = (
        "· 固定在左侧栏最底部，设置入口的正上方",
        "· 切换会话、滚动对话都不影响；点齿轮可自定义",
        "· 上：余额（与「设置 → 账户」同源）",
        "· 下：24 小时高峰 / 空闲条 + 当前时刻圆环",
    )
    for index, line in enumerate(lines):
        draw.text((u(348), u(396 + index * 22)), line, font=f_body, fill=SOFT)

    draw.text((u(24), u(552)), "示意图：卡片不随对话滚动，侧边栏收窄时只显示金额与时间条。", font=f_small, fill=MUTED)

    image.resize((W, H), Image.LANCZOS).save("docs/where.png", optimize=True)
    print("wrote docs/where.png", (W, H))


if __name__ == "__main__":
    build()
