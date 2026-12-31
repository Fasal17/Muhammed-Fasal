"""Record real WebGL poses in Chromium at deterministic 24 fps animation times."""

import base64
from pathlib import Path
import shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

dest = Path("docs/character")
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"]
    )
    p = b.new_page(viewport=dict(width=400, height=500))
    p.route(
        "**/*",
        lambda r: r.continue_() if r.request.url.startswith(sys.argv[1]) else r.abort(),
    )
    p.goto(sys.argv[1])
    p.set_content(
        '<body style="margin:0"><canvas style="width:400px;height:500px"></canvas></body>'
    )
    p.evaluate(
        """async base=>{
    const mod=await import(base+'assets/character/figure.js')
    const canvas=document.querySelector('canvas')
    const engine=await mod.create(canvas,{quality:'high'},new AbortController().signal)
    const out=document.createElement('canvas')
    out.width=400;out.height=500
    const ctx=out.getContext('2d'),background=ctx.createRadialGradient(200,130,20,190,210,330)
    background.addColorStop(0,'#34335b');background.addColorStop(1,'#07111e')
    window.record=(i,action,mood,yaw,age)=>{
      engine.frame({time:i/24,dt:1/24,action,mood,x:Math.sin(i/16)*.3,y:.1,facing:0,still:false,age,speed:1,outfit:'professional',accent:'#58e0b2',lighting:1,yaw})
      ctx.fillStyle=background;ctx.fillRect(0,0,400,500)
      ctx.fillStyle='#030a18';ctx.beginPath();ctx.ellipse(200,482,84,10,0,0,Math.PI*2);ctx.fill()
      ctx.drawImage(canvas,0,0)
      ctx.fillStyle='#68e8c4';ctx.font='bold 15px monospace';ctx.fillText('MF / '+action.toUpperCase(),16,30)
      return out.toDataURL().split(',')[1]
    }
    }""",
        sys.argv[1],
    )
    for i in range(180):
        data = p.evaluate(
            """i=>{
        const [action,mood,dir]=[
          ['wave','friendly',.2],['walk','determined',1.08],['think','curious',.43],
          ['pointLeft','excited',-.2],['dance','happy',0],['bow','proud',.2]][Math.floor(i/30)]
        const age=i%30/24; window.angle=(window.angle||0)*.83+dir*.17
        return record(i,action,mood,window.angle,age)
        }""",
            i,
        )
        (Path(tmp) / f"{i:03}.png").write_bytes(base64.b64decode(data))
    b.close()
    command = [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-framerate",
        "24",
        "-i",
        tmp + "/%03d.png",
    ]
    subprocess.run(
        command
        + [
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "17",
            "-movflags",
            "+faststart",
            str(dest / "preview.mp4"),
        ],
        check=True,
    )
    subprocess.run(
        command
        + [
            "-filter_complex",
            "fps=12,scale=280:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer",
            "-loop",
            "0",
            str(dest / "preview.gif"),
        ],
        check=True,
    )
