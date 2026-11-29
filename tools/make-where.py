"""Render docs/where.png: the whole client window with the card highlighted.

Draws at 1.5x of the diagram coordinates so the PNG stays sharp on GitHub.

Run with the bundled runtime:
    python tools/make-where.py
"""

from PIL import Image, ImageDraw, ImageFont

S = 1.5
W, H = round(900 * S), round(578 * S)

FONT = "C:/Windows/Fonts/msyh.ttc"
f_title = ImageFont.truetype(FONT, round(13 * S))
f_body = ImageFont.truetype(FONT, round(12 * S))
f_small = ImageFont.truetype(FONT, round(11 * S))
f_cap = ImageFont.truetype(FONT, round(10.5 * S))

BLUE = (47, 111, 235)
INK = (17, 24, 39)
MUTED = (107, 114, 128)
SOFT = (51, 65, 85)
GRAY = (120, 128, 140)


def s(value):
    return round(value * S)


def dashed(draw, box, color, width=2, dash=7, gap=5):
    x0, y0, x1, y1 = box
    for x in range(x0, x1, dash + gap):
        draw.line((x, y0, min(x + dash, x1), y0), fill=color, width=width)
        draw.line((x, y1, min(x + dash, x1), y1), fill=color, width=width)
    for y in range(y0, y1, dash + gap):
        draw.line((x0, y, x0, min(y + dash, y1)), fill=color, width=width)
        draw.line((x1, y, x1, min(y + dash, y1)), fill=color, width=width)


def draw_gear(draw, cx, cy, outer=9.0, teeth=6):
    import math

    root = outer * 0.75
    step = math.tau / teeth
    half = 0.4
    points = []
    for index in range(teeth):
        angle = index * step - math.pi / 2
        for radius, offset in ((root, -half), (outer, -half * 0.55), (outer, half * 0.55), (root, half)):
            a = angle + offset
            points.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    draw.line(points + [points[0]], fill=GRAY, width=max(1, round(1.2 * S)), joint="curve")
    hub = outer * 0.28
    draw.ellipse((cx - hub, cy - hub, cx + hub, cy + hub), outline=GRAY, width=max(1, round(1.2 * S)))


def blend(color, alpha, background=(255, 255, 255)):
    return tuple(round(background[i] * (1 - alpha) + color[i] * alpha) for i in range(3))


def build():
    image = Image.new("RGB", (W, H), (244, 246, 249))
    draw = ImageDraw.Draw(image)

    # window
    draw.rounded_rectangle((s(24), s(24), s(876), s(536)), radius=s(10), fill=(255, 255, 255), outline=(229, 231, 235), width=2)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # sidebar
    d.rectangle((s(24), s(24), s(260), s(536)), fill=(238, 241, 245))
    d.text((s(40), s(52)), "DeepSeek Harness", font=f_small, fill=MUTED)
    d.rounded_rectangle((s(40), s(72), s(244), s(100)), radius=s(8), fill=(226, 232, 240))
    d.text((s(56), s(80)), "+ 新建会话", font=f_small, fill=(100, 116, 139))

    for index in range(5):
        top = s(116 + index * 32)
        d.rounded_rectangle((s(40), top, s(244), top + s(24)), radius=s(6), fill=(230, 235, 242))

    # card
    d.rounded_rectangle((s(36), s(430), s(248), s(484)), radius=s(8), fill=(255, 255, 255), outline=(203, 213, 225), width=2)
    label, amount = "余额：", "123.45 元"
    total = f_small.getlength(label) + f_small.getlength(amount)
    start = s(142) - total / 2
    d.text((start, s(443)), label, font=f_small, fill=MUTED)
    d.text((start + f_small.getlength(label), s(443)), amount, font=f_small, fill=INK)
    draw_gear(d, s(236), s(447), outer=s(7))

    bar_y = s(462)
    bar_h = s(6)
    edges = [(0, 540, 0.2), (540, 720, 0.38), (720, 840, 0.2), (840, 1080, 0.38), (1080, 1440, 0.2)]
    for start_m, end_m, alpha in edges:
        x0 = s(44) + start_m / 1440 * s(196)
        x1 = s(44) + end_m / 1440 * s(196)
        d.rounded_rectangle((x0, bar_y, x1, bar_y + bar_h), radius=s(1), fill=blend(INK, alpha))
    dot_x = s(44) + 1122 / 1440 * s(196)
    cy = bar_y + bar_h / 2
    d.ellipse((dot_x - s(5), cy - s(5), dot_x + s(5), cy + s(5)), fill=(134, 217, 140), outline=(255, 255, 255), width=2)
    d.ellipse((dot_x - s(1.6), cy - s(1.6), dot_x + s(1.6), cy + s(1.6)), fill=(255, 255, 255))

    # settings entry
    d.rounded_rectangle((s(36), s(492), s(248), s(518)), radius=s(6), fill=(226, 232, 240))
    d.text((s(48), s(499)), "设置", font=f_small, fill=(100, 116, 139))

    # main area
    d.rectangle((s(260), s(24), s(876), s(536)), fill=(255, 255, 255))
    d.line((s(260), s(72), s(876), s(72)), fill=(238, 240, 243), width=2)
    d.rounded_rectangle((s(284), s(42), s(464), s(56)), radius=s(4), fill=(229, 231, 235))
    d.rounded_rectangle((s(300), s(104), s(720), s(144)), radius=s(8), fill=(241, 245, 249))
    for top, width in ((160, 300), (184, 360), (296, 300), (320, 330)):
        d.rounded_rectangle((s(300), s(top), s(300 + width), s(top + 16)), radius=s(4), fill=(233, 237, 243))
    d.rounded_rectangle((s(440), s(220), s(820), s(276)), radius=s(8), fill=(232, 240, 254))

    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle((s(24), s(24), s(876), s(536)), radius=s(10), fill=255)
    image.paste(layer, (0, 0), mask)
    draw = ImageDraw.Draw(image)

    # highlight + arrow + callout
    dashed(draw, (s(30), s(424), s(254), s(490)), BLUE, width=2)
    draw.line((s(330), s(430), s(262), s(452)), fill=BLUE, width=2)
    draw.polygon([(s(262), s(452)), (s(276), s(444)), (s(272), s(458))], fill=BLUE)

    draw.rounded_rectangle((s(330), s(360), s(800), s(488)), radius=s(10), fill=(239, 246, 255), outline=(191, 219, 254), width=2)
    draw.text((s(348), s(374)), "余额与计价时段卡片在这里", font=f_title, fill=(29, 78, 216))
    lines = [
        "· 固定在左侧栏最底部，设置入口的正上方",
        "· 切换会话、滚动对话都不影响；点齿轮可自定义",
        "· 上：余额（与「设置 → 账户」同源）",
        "· 下：24 小时高峰 / 空闲条 + 当前时刻圆环",
    ]
    for index, line in enumerate(lines):
        draw.text((s(348), s(398 + index * 20)), line, font=f_body, fill=SOFT)

    draw.text((s(24), s(552)), "示意图：卡片不随对话滚动，侧边栏收窄时只显示金额与时间条。", font=f_small, fill=MUTED)

    image.save("docs/where.png", optimize=True)
    print("wrote docs/where.png", image.size)


if __name__ == "__main__":
    build()
