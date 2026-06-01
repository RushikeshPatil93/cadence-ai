function sanitizeForHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function convertInlineMarkdown(line: string): string {
  // **bold**
  line = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  // [text](url)
  line = line.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g,
    '<a href="$2" style="color:#FF6B35;text-decoration:underline;">$1</a>'
  );
  // bare URLs not already in an anchor
  line = line.replace(
    /(?<![">])(https?:\/\/[^\s<"]+)/g,
    '<a href="$1" style="color:#FF6B35;text-decoration:underline;">$1</a>'
  );
  return line;
}

export function renderEmailBodyForDisplay(plainText: string): string {
  if (!plainText) return "";
  let s = plainText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  s = s.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#FF6B35;text-decoration:underline;">$1</a>'
  );
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  return s;
}

export function convertEmailBodyToHtml(plainText: string): string {
  const paragraphStyle =
    'style="margin:0 0 16px 0;line-height:1.6;font-family:Arial,sans-serif;font-size:15px;color:#1a1a1a;"';

  const blocks = plainText
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const htmlBlocks = blocks.map((block) => {
    const lines = block
      .split("\n")
      .map((l) => sanitizeForHtml(l.trim()))
      .filter(Boolean)
      .map(convertInlineMarkdown);

    return `<p ${paragraphStyle}>${lines.join("<br>")}</p>`;
  });

  return htmlBlocks.join("\n");
}

export function buildPreviewHtml(
  subject: string,
  bodyHtml: string,
  emailIndex: number
): string {
  const label = `Email ${emailIndex}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${sanitizeForHtml(subject)}</title>
<style>
  body{margin:0;padding:32px 16px;background:#f4f4f5;font-family:Arial,sans-serif;}
  .card{max-width:640px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.1);}
  .header{background:#1a1a1a;padding:20px 28px;}
  .header-label{color:#9ca3af;font-size:12px;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;}
  .subject{color:#fff;font-size:18px;font-weight:600;line-height:1.4;}
  .body{padding:28px;}
  .footer{padding:16px 28px;border-top:1px solid #e5e7eb;color:#9ca3af;font-size:12px;}
</style>
</head>
<body>
<div class="card">
  <div class="header">
    <div class="header-label">${sanitizeForHtml(label)}</div>
    <div class="subject">${sanitizeForHtml(subject)}</div>
  </div>
  <div class="body">
    ${bodyHtml}
  </div>
  <div class="footer">Preview rendered by Cadence.ai Outreach Agent — not sent</div>
</div>
</body>
</html>`;
}
