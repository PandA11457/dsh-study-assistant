#!/usr/bin/env python3
"""Local document-to-text extraction for the DSH Study Archive plugin.

The plugin calls this helper only for binary formats. Text is extracted on the
local machine and the returned text is then handed to the user's current DSH
model by index.js. No third-party API key or network request is used here.
"""
from __future__ import annotations

import argparse
import importlib
import importlib.metadata
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import uuid
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET


MAX_ZIP_UNCOMPRESSED = 320 * 1024 * 1024
# A scanned textbook is a first-class source, not a short sample.  The previous
# 32-page cap silently discarded chapters 7–10 of a 277-page calculus book.
# Keep a generous safety ceiling while allowing a complete course textbook to
# reach the reader.  Pages with a usable text layer never consume OCR work.
MAX_OCR_PAGES = 360
MAX_PDF_PAGES = 1000


class ExtractError(RuntimeError):
    pass


def _arg_text() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")


def _clean(text: str) -> str:
    text = text.replace("\ufeff", "").replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{4,}", "\n\n\n", text)
    return text.strip()


def _read_member(archive: zipfile.ZipFile, name: str) -> bytes:
    try:
        info = archive.getinfo(name)
    except KeyError as exc:
        raise ExtractError(f"文档缺少必要部件：{name}") from exc
    if info.file_size > MAX_ZIP_UNCOMPRESSED:
        raise ExtractError("文档解压后的单部件过大，已停止解析。")
    return archive.read(info)


def _guard_zip(archive: zipfile.ZipFile) -> None:
    if sum(item.file_size for item in archive.infolist()) > MAX_ZIP_UNCOMPRESSED:
        raise ExtractError("文档解压后体积过大，已停止解析。")


def extract_docx(path: Path) -> tuple[str, str, list[str], dict]:
    w = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    try:
        with zipfile.ZipFile(path) as archive:
            _guard_zip(archive)
            root = ET.fromstring(_read_member(archive, "word/document.xml"))
    except zipfile.BadZipFile as exc:
        raise ExtractError("无法读取 DOCX：文件不是有效的 Office Open XML 压缩包。") from exc
    except ET.ParseError as exc:
        raise ExtractError("无法解析 DOCX 正文 XML。") from exc

    def paragraph_text(p: ET.Element) -> str:
        pieces: list[str] = []
        for node in p.iter():
            if node.tag == w + "t" and node.text:
                pieces.append(node.text)
            elif node.tag == w + "tab":
                pieces.append("\t")
            elif node.tag in (w + "br", w + "cr"):
                pieces.append("\n")
        return "".join(pieces).strip()

    def heading_prefix(p: ET.Element) -> str:
        style = p.find(f"{w}pPr/{w}pStyle")
        value = style.get(w + "val", "") if style is not None else ""
        if re.search(r"(?:heading|标题)\s*([1-6])", value, re.I):
            level = int(re.search(r"([1-6])", value).group(1))
            return "#" * min(level, 4) + " "
        if re.search(r"(?:^title$|文档标题)", value, re.I):
            return "# "
        return ""

    lines: list[str] = []
    paragraphs = 0
    tables = 0
    body = root.find(w + "body")
    if body is None:
        raise ExtractError("DOCX 中没有找到正文。")
    for child in body:
        if child.tag == w + "p":
            text = paragraph_text(child)
            if text:
                lines.append(heading_prefix(child) + text)
                paragraphs += 1
        elif child.tag == w + "tbl":
            tables += 1
            for row in child.findall(w + "tr"):
                cells: list[str] = []
                for cell in row.findall(w + "tc"):
                    cell_text = " ".join(filter(None, (paragraph_text(p) for p in cell.findall(w + "p"))))
                    cells.append(cell_text.replace("\n", " "))
                if any(cells):
                    lines.append(" | ".join(cells))
    return "\n\n".join(lines), "docx-xml", [], {"paragraphs": paragraphs, "tables": tables}


def extract_xlsx(path: Path) -> tuple[str, str, list[str], dict]:
    s = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    r = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
    rel_ns = "{http://schemas.openxmlformats.org/package/2006/relationships}"
    try:
        with zipfile.ZipFile(path) as archive:
            _guard_zip(archive)
            workbook = ET.fromstring(_read_member(archive, "xl/workbook.xml"))
            shared: list[str] = []
            if "xl/sharedStrings.xml" in archive.namelist():
                sst = ET.fromstring(_read_member(archive, "xl/sharedStrings.xml"))
                for si in sst.findall(s + "si"):
                    chunks: list[str] = []
                    for child in si:
                        if child.tag == s + "t":
                            chunks.append(child.text or "")
                        elif child.tag == s + "r":
                            chunks.extend((node.text or "") for node in child.iter(s + "t"))
                    shared.append("".join(chunks))
            rel_targets: dict[str, str] = {}
            if "xl/_rels/workbook.xml.rels" in archive.namelist():
                rels = ET.fromstring(_read_member(archive, "xl/_rels/workbook.xml.rels"))
                for rel in rels.findall(rel_ns + "Relationship"):
                    rel_targets[rel.get("Id", "")] = rel.get("Target", "")
            output: list[str] = []
            warnings: list[str] = []
            sheets = workbook.find(s + "sheets")
            sheet_rows = 0
            for sheet in list(sheets) if sheets is not None else []:
                sheet_name = sheet.get("name", "工作表")
                target = rel_targets.get(sheet.get(r + "id", ""), "")
                target = target.lstrip("/")
                if not target.startswith("xl/"):
                    target = "xl/" + target.lstrip("./")
                target = target.replace("/../", "/")
                if target not in archive.namelist():
                    warnings.append(f"未找到工作表《{sheet_name}》的数据部件，已跳过。")
                    continue
                root = ET.fromstring(_read_member(archive, target))
                lines: list[str] = []
                for row in root.iter(s + "row"):
                    values: list[str] = []
                    for cell in row.findall(s + "c"):
                        kind = cell.get("t", "")
                        value = ""
                        if kind == "inlineStr":
                            value = "".join(node.text or "" for node in cell.iter(s + "t"))
                        else:
                            raw = cell.find(s + "v")
                            value = raw.text if raw is not None and raw.text else ""
                            if kind == "s" and value.isdigit():
                                index = int(value)
                                value = shared[index] if 0 <= index < len(shared) else value
                            elif kind == "b":
                                value = "TRUE" if value == "1" else "FALSE"
                        value = value.replace("\n", " ").strip()
                        if value:
                            values.append(value)
                    if values:
                        lines.append(" | ".join(values))
                        sheet_rows += 1
                if lines:
                    output.append(f"## 工作表：{sheet_name}\n\n" + "\n".join(lines))
            return "\n\n".join(output), "xlsx-xml", warnings, {"sheets": len(list(sheets)) if sheets is not None else 0, "rows": sheet_rows}
    except zipfile.BadZipFile as exc:
        raise ExtractError("无法读取 XLSX：文件不是有效的 Office Open XML 压缩包。") from exc
    except ET.ParseError as exc:
        raise ExtractError("无法解析 Excel 工作簿 XML。") from exc


def extract_pptx(path: Path) -> tuple[str, str, list[str], dict]:
    a = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    try:
        with zipfile.ZipFile(path) as archive:
            _guard_zip(archive)
            slides: list[tuple[int, str]] = []
            for name in archive.namelist():
                match = re.fullmatch(r"ppt/slides/slide(\d+)\.xml", name)
                if match:
                    slides.append((int(match.group(1)), name))
            slides.sort()
            output: list[str] = []
            for number, name in slides:
                root = ET.fromstring(_read_member(archive, name))
                paragraphs: list[str] = []
                for paragraph in root.iter(a + "p"):
                    parts: list[str] = []
                    for node in paragraph.iter():
                        if node.tag == a + "t" and node.text:
                            parts.append(node.text)
                        elif node.tag == a + "br":
                            parts.append("\n")
                    text = "".join(parts).strip()
                    if text:
                        paragraphs.append(text)
                if paragraphs:
                    output.append(f"## 幻灯片 {number}\n\n" + "\n".join(paragraphs))
            return "\n\n".join(output), "pptx-xml", [], {"slides": len(slides), "nonempty_slides": len(output)}
    except zipfile.BadZipFile as exc:
        raise ExtractError("无法读取 PPTX：文件不是有效的 Office Open XML 压缩包。") from exc
    except ET.ParseError as exc:
        raise ExtractError("无法解析 PowerPoint 幻灯片 XML。") from exc


# Windows built-in OCR, called in a separate PowerShell process. The bitmap is
# loaded through an in-memory stream so it does not depend on WinRT's file
# picker/broker permissions and works for temp files outside known libraries.
_OCR_SCRIPT = r"""
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataWriter, Windows.Foundation, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq "IAsyncOperation``1"
})[0]
function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}
$imagePath = (Resolve-Path $args[0]).Path
$outPath = $args[1]
$bytes = [IO.File]::ReadAllBytes($imagePath)
$stream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
$writer = [Windows.Storage.Streams.DataWriter]::new($stream)
$writer.WriteBytes($bytes)
[void](Await ($writer.StoreAsync()) ([uint32]))
[void](Await ($writer.FlushAsync()) ([bool]))
$writer.DetachStream()
$stream.Seek(0)
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = $null
foreach ($tag in @("zh-Hans-CN", "zh-CN", "zh-Hans")) {
    try { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($tag)) } catch { }
    if ($engine) { break }
}
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (-not $engine) { throw "no OCR engine" }
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
[IO.File]::WriteAllText($outPath, $result.Text, [Text.Encoding]::UTF8)
"""


def _windows_ocr(image: Path, workdir: Path) -> str:
    if os.name != "nt" or not shutil.which("powershell"):
        raise ExtractError("扫描件 OCR 需要 Windows 10/11 内置的 Windows OCR（当前系统不可用）。")
    script = workdir / "ocr_once.ps1"
    if not script.exists():
        script.write_text(_OCR_SCRIPT, encoding="utf-8-sig")
    output = image.with_suffix(".ocr.txt")
    try:
        subprocess.run(
            ["powershell", "-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", str(script), str(image), str(output)],
            capture_output=True, timeout=90, check=True,
            creationflags=0x08000000 if os.name == "nt" else 0,
        )
    except subprocess.CalledProcessError as exc:
        detail = (exc.stderr or b"").decode("utf-8", errors="ignore").strip().splitlines()
        raise ExtractError(f"Windows OCR 失败：{detail[0][:220] if detail else '退出码 ' + str(exc.returncode)}") from exc
    except (subprocess.SubprocessError, OSError) as exc:
        raise ExtractError(f"Windows OCR 失败：{exc}") from exc
    if not output.exists():
        return ""
    text = output.read_text(encoding="utf-8", errors="ignore")
    text = re.sub(r"(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])", "", text)
    return text.strip()


def extract_image(path: Path) -> tuple[str, str, list[str], dict]:
    # Keep OCR scratch files beside the (plugin-owned) upload copy. This also
    # works when the host runs under a restricted Windows temp directory.
    temp_root = path.parent / f".dsh-study-ocr-{uuid.uuid4().hex[:10]}"
    temp_root.mkdir(parents=True, exist_ok=True)
    try:
        # Normalise every accepted image to PNG while bounding the rendered size.
        from PIL import Image
        with Image.open(path) as original:
            original.seek(0)
            image = original.convert("RGB")
            image.thumbnail((3200, 3200))
            normalised = temp_root / "image.png"
            image.save(normalised, format="PNG")
        text = _windows_ocr(normalised, temp_root)
        return text, "windows-ocr", [], {"images": 1, "width": image.width, "height": image.height}
    except ExtractError:
        raise
    except Exception as exc:
        raise ExtractError(f"无法读取图片：{exc}") from exc
    finally:
        shutil.rmtree(temp_root, ignore_errors=True)


def extract_pdf(path: Path, max_chars: int) -> tuple[str, str, list[str], dict]:
    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise ExtractError("当前 Python 缺少 pypdf，无法读取 PDF。请执行：python -m pip install pypdf pypdfium2 pillow") from exc
    logging.getLogger("pypdf").setLevel(logging.ERROR)
    try:
        reader = PdfReader(str(path))
    except Exception as exc:
        raise ExtractError(f"无法打开 PDF：{exc}") from exc
    if reader.is_encrypted:
        try:
            ok = reader.decrypt("")
        except Exception:
            ok = False
        if not ok:
            raise ExtractError("该 PDF 已加密，无法读取正文；请先解除密码保护后再导入。")
    total_pages = len(reader.pages)
    limit_pages = min(total_pages, MAX_PDF_PAGES)
    parts: list[str] = []
    warnings: list[str] = []
    ocr_pages: list[int] = []
    text_pages = 0
    used_chars = 0
    truncated = False
    ocr_failed = False
    temp_root: Path | None = None
    pdfium_doc = None
    try:
        for index in range(limit_pages):
            page_number = index + 1
            try:
                text = _clean(reader.pages[index].extract_text() or "")
            except Exception:
                text = ""
            meaningful = sum(ch.isalnum() for ch in text)
            if meaningful < 24 and not ocr_failed:
                try:
                    if pdfium_doc is None:
                        try:
                            import pypdfium2 as pdfium
                        except ImportError as exc:
                            raise ExtractError("扫描版 PDF 需要 pypdfium2 与 Pillow 才能 OCR。请执行：python -m pip install pypdf pypdfium2 pillow") from exc
                        pdfium_doc = pdfium.PdfDocument(str(path))
                    if temp_root is None:
                        temp_root = path.parent / f".dsh-study-pdf-ocr-{uuid.uuid4().hex[:10]}"
                        temp_root.mkdir(parents=True, exist_ok=True)
                    if len(ocr_pages) < MAX_OCR_PAGES:
                        image_path = temp_root / f"page_{page_number}.png"
                        pdfium_doc[index].render(scale=2.0).to_pil().save(image_path, format="PNG")
                        ocr_text = _windows_ocr(image_path, temp_root)
                        if len(ocr_text) > meaningful:
                            text = _clean(ocr_text)
                            ocr_pages.append(page_number)
                        else:
                            warnings.append(f"第 {page_number} 页 OCR 未识别到有效文字。")
                    else:
                        warnings.append(f"OCR 仅处理前 {MAX_OCR_PAGES} 页；第 {page_number} 页及之后保留可复制的文字层。")
                        ocr_failed = True
                except ExtractError as exc:
                    ocr_failed = True
                    message = f"扫描页 OCR 不可用（{exc}），已保留可提取的文字层。"
                    if message not in warnings:
                        warnings.append(message)
            if text:
                block = f"[第 {page_number} 页]\n{text}"
                if used_chars + len(block) + 2 > max_chars:
                    remaining = max(0, max_chars - used_chars - 2)
                    if remaining > 40:
                        parts.append(block[:remaining].rstrip())
                    truncated = True
                    break
                parts.append(block)
                used_chars += len(block) + 2
                text_pages += 1
        if total_pages > limit_pages:
            warnings.append(f"PDF 共 {total_pages} 页，仅处理前 {limit_pages} 页；建议拆分文件。")
        if not parts:
            if ocr_failed:
                raise ExtractError("该 PDF 没有可提取的文字层，且本机 OCR 未能识别（" + (warnings[0] if warnings else "没有可识别内容") + "）。")
            raise ExtractError("该 PDF 没有可提取的文字；它可能是扫描件或纯图片。")
        method = "pypdf-text+windows-ocr" if ocr_pages else "pypdf-text"
        return "\n\n".join(parts), method, warnings, {
            "pages": total_pages, "processed_pages": text_pages, "ocr_pages": ocr_pages,
            "truncated": truncated, "chars": len("\n\n".join(parts)),
        }
    finally:
        if pdfium_doc is not None:
            try:
                pdfium_doc.close()
            except Exception:
                pass
        if temp_root is not None:
            shutil.rmtree(temp_root, ignore_errors=True)


def extract(path: Path, name: str, max_chars: int) -> dict:
    suffix = Path(name).suffix.lower()
    method: str
    warnings: list[str]
    meta: dict
    if suffix == ".pdf":
        raw, method, warnings, meta = extract_pdf(path, max_chars)
    elif suffix in (".docx", ".docm"):
        raw, method, warnings, meta = extract_docx(path)
    elif suffix in (".xlsx", ".xlsm"):
        raw, method, warnings, meta = extract_xlsx(path)
    elif suffix in (".pptx", ".pptm"):
        raw, method, warnings, meta = extract_pptx(path)
    elif suffix in (".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff", ".webp"):
        raw, method, warnings, meta = extract_image(path)
    else:
        raise ExtractError(f"暂不支持 {suffix or '该'} 文件格式。支持 PDF、DOCX、XLSX、PPTX 与常见图片；旧版 DOC/XLS/PPT 请先另存为 Office Open XML 或 PDF。")
    raw = _clean(raw)
    if not raw:
        raise ExtractError("没有从文件中提取到可用文字。扫描件可尝试提高清晰度后再次导入。")
    truncated = bool(meta.get("truncated"))
    if len(raw) > max_chars:
        raw = raw[:max_chars].rstrip()
        truncated = True
    if truncated:
        warnings.append(f"提取内容超过 {max_chars:,} 字符，已保留前 {len(raw):,} 字符；如需覆盖完整内容，请拆分文件后分别导入。")
    return {
        "ok": True,
        "text": raw,
        "method": method,
        "warnings": warnings,
        "metadata": {**meta, "truncated": truncated, "characters": len(raw), "format": suffix.lstrip(".")},
    }


REQUIRED_PYTHON_PACKAGES = (
    ("pypdf", "pypdf", "pypdf>=5.0"),
    ("pypdfium2", "pypdfium2", "pypdfium2>=4.0"),
    ("Pillow", "PIL", "Pillow>=10.0"),
)


def _ocr_capability() -> dict:
    """Probe the optional Windows OCR runtime without opening a real document."""
    if os.name != "nt" or not shutil.which("powershell"):
        return {"available": False, "reason": "Windows 10/11 内置 OCR 仅在 Windows 上可用；当前系统只能读取文本层、Office 文档和文本类资料。", "languages": []}
    script = r'''
$ErrorActionPreference = "Stop"
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$langs = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { $_.LanguageTag })
Write-Output ($langs -join ",")
'''
    try:
        probe = subprocess.run(
            ["powershell", "-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-Command", script],
            capture_output=True, timeout=15,
            creationflags=0x08000000 if os.name == "nt" else 0,
        )
    except (subprocess.SubprocessError, OSError) as exc:
        return {"available": False, "reason": f"Windows OCR 预检失败：{str(exc)[:160]}", "languages": []}
    languages = [x.strip() for x in probe.stdout.decode("utf-8", errors="ignore").strip().split(",") if x.strip()]
    if probe.returncode == 0 and languages:
        return {"available": True, "reason": "Windows 内置 OCR 可用。", "languages": languages}
    detail = probe.stderr.decode("utf-8", errors="ignore").strip().splitlines()
    reason = detail[0][:160] if detail else "系统没有可用的 OCR 语言包，请在 Windows 设置中安装中文（简体）语言及光学字符识别组件。"
    return {"available": False, "reason": reason, "languages": languages}


def dependency_report() -> dict:
    requirements = Path(__file__).with_name("requirements.txt")
    packages = []
    for dist, module, requirement in REQUIRED_PYTHON_PACKAGES:
        item = {"id": dist, "module": module, "requirement": requirement, "installed": False, "version": ""}
        try:
            importlib.import_module(module)
            item["installed"] = True
            try:
                item["version"] = importlib.metadata.version(dist)
            except importlib.metadata.PackageNotFoundError:
                item["version"] = ""
        except Exception as exc:
            item["error"] = f"{type(exc).__name__}: {str(exc)[:160]}"
        packages.append(item)
    ocr = _ocr_capability()
    return {
        "ready": all(item["installed"] for item in packages),
        "python": {"executable": sys.executable, "version": sys.version.split()[0]},
        "packages": packages,
        "missing": [item["requirement"] for item in packages if not item["installed"]],
        "ocr": ocr,
        "requirements": str(requirements),
        "installHint": f'"{sys.executable}" -m pip install -r "{requirements}"',
    }


def install_dependencies(timeout: int = 240) -> dict:
    requirements = Path(__file__).with_name("requirements.txt")
    if not requirements.is_file():
        raise ExtractError("未找到 requirements.txt，无法自动安装预处理依赖。")
    try:
        proc = subprocess.run(
            [sys.executable, "-m", "pip", "install", "--disable-pip-version-check", "-r", str(requirements)],
            capture_output=True, timeout=timeout,
            creationflags=0x08000000 if os.name == "nt" else 0,
        )
    except subprocess.TimeoutExpired as exc:
        raise ExtractError("下载预处理依赖超时。请检查网络后重试，或手动执行预检报告中的安装命令。") from exc
    if proc.returncode != 0:
        tail = (proc.stderr or proc.stdout or b"").decode("utf-8", errors="replace").strip().splitlines()
        raise ExtractError("自动安装预处理依赖失败：" + (tail[-1][:240] if tail else f"pip 退出码 {proc.returncode}"))
    return dependency_report()


def main() -> int:
    _arg_text()
    parser = argparse.ArgumentParser()
    parser.add_argument("--input")
    parser.add_argument("--name")
    parser.add_argument("--max-chars", type=int, default=3_000_000)
    parser.add_argument("--check-deps", action="store_true")
    parser.add_argument("--install-deps", action="store_true")
    args = parser.parse_args()
    try:
        if args.check_deps or args.install_deps:
            report = install_dependencies() if args.install_deps else dependency_report()
            result = {"ok": True, "report": report}
        else:
            if not args.input or not args.name:
                parser.error("--input and --name are required unless --check-deps or --install-deps is used")
            result = extract(Path(args.input), args.name, max(2000, int(args.max_chars)))
    except ExtractError as exc:
        result = {"ok": False, "error": str(exc)}
    except Exception as exc:  # never leak a traceback into the protocol stream
        result = {"ok": False, "error": f"解析文件时发生内部错误：{type(exc).__name__}: {str(exc)[:300]}"}
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result.get("ok") else 2


if __name__ == "__main__":
    raise SystemExit(main())
