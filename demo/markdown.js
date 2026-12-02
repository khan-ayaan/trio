(function () {
  'use strict';

  var HTML_ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) { return HTML_ESCAPE_MAP[ch]; });
  }

  function sanitizeUrl(rawUrl) {
    var trimmed = String(rawUrl == null ? '' : rawUrl).trim();
    if (!trimmed) return null;
    var cleaned = trimmed.replace(/[\u0000-\u0020\u007F]+/g, '').toLowerCase();
    if (cleaned.indexOf('//') === 0) return null;
    if (cleaned.charAt(0) === '#') return trimmed;
    if (/^[^/?#]*:/.test(cleaned)) {
      return /^(https?:|data:image\/)/i.test(cleaned) ? trimmed : null;
    }
    return trimmed;
  }

  function formatEmphasis(escaped) {
    return escaped
      .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*((?:[^*]|\*[^*])+?\*?)\*\*(?!\*)/g, function (_, inner) {
        return '<strong>' + inner.replace(/\*([^*]+)\*/g, '<em>$1</em>') + '</strong>';
      })
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function replaceCodeSpans(str, stash) {
    var out = '';
    var pos = 0;
    while (pos < str.length) {
      var openStart = str.indexOf('`', pos);
      if (openStart === -1) {
        out += str.slice(pos);
        break;
      }
      out += str.slice(pos, openStart);
      var openEnd = openStart;
      while (openEnd < str.length && str.charAt(openEnd) === '`') openEnd++;
      var tickLen = openEnd - openStart;
      var searchPos = openEnd;
      var matched = false;
      while (searchPos < str.length) {
        var closeStart = str.indexOf('`', searchPos);
        if (closeStart === -1) break;
        var closeEnd = closeStart;
        while (closeEnd < str.length && str.charAt(closeEnd) === '`') closeEnd++;
        if (closeEnd - closeStart === tickLen) {
          var code = str.slice(openEnd, closeStart).replace(/\r?\n/g, ' ');
          if (code.length >= 2 && code.charAt(0) === ' ' && code.charAt(code.length - 1) === ' ' && /[^ ]/.test(code)) {
            code = code.slice(1, -1);
          }
          out += stash('<code>' + escapeHtml(code) + '</code>', str.slice(openStart, closeEnd));
          pos = closeEnd;
          matched = true;
          break;
        }
        searchPos = closeEnd;
      }
      if (!matched) {
        out += str.slice(openStart, openEnd);
        pos = openEnd;
      }
    }
    return out;
  }

  function isSpace(ch) {
    return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v';
  }

  function buildParenMap(str) {
    var map = new Int32Array(str.length);
    var stack = [];
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (ch === '\\' && i + 1 < str.length && !isSpace(str.charAt(i + 1))) {
        i++;
        continue;
      }
      if (ch === '(') {
        stack.push(i);
      } else if (ch === ')') {
        if (stack.length > 0) map[stack.pop()] = i;
      } else if (isSpace(ch)) {
        stack.length = 0;
      }
    }
    return map;
  }

  function parseInline(raw) {
    var text = String(raw == null ? '' : raw).replace(/\u0000/g, '');
    var htmlTokens = [];
    var rawTokens = [];

    function stash(html, rawText) {
      var idx = htmlTokens.length;
      htmlTokens.push(html);
      rawTokens.push(rawText);
      return '\u0000TOK' + idx + '\u0000';
    }

    function restoreRaw(str) {
      return str.replace(/\u0000TOK(\d+)\u0000/g, function (_, idx) { return rawTokens[Number(idx)]; });
    }

    text = replaceCodeSpans(text, stash);

    function replaceImages(str) {
      if (str.indexOf('![') === -1 || str.indexOf('](') === -1) return str;
      var parenMap = buildParenMap(str);
      var out = '';
      var pos = 0;
      while (pos < str.length) {
        var bang = str.indexOf('![', pos);
        if (bang === -1) {
          out += str.slice(pos);
          break;
        }
        var closeBracket = str.indexOf(']', bang + 2);
        if (closeBracket === -1) {
          out += str.slice(pos);
          break;
        }
        var openBracket = str.lastIndexOf('[', closeBracket - 1);
        if (openBracket - 1 < pos || str.charAt(openBracket - 1) !== '!' || str.charAt(closeBracket + 1) !== '(') {
          out += str.slice(pos, closeBracket + 1);
          pos = closeBracket + 1;
          continue;
        }
        var closeParen = parenMap[closeBracket + 1];
        if (closeParen === 0) {
          out += str.slice(pos, closeBracket + 1);
          pos = closeBracket + 1;
          continue;
        }
        out += str.slice(pos, openBracket - 1);
        var altRaw = restoreRaw(str.slice(openBracket + 1, closeBracket));
        var safe = sanitizeUrl(restoreRaw(str.slice(closeBracket + 2, closeParen)));
        out += safe
          ? stash('<img src="' + escapeHtml(safe) + '" alt="' + escapeHtml(altRaw) + '">', altRaw)
          : stash(escapeHtml(altRaw), altRaw);
        pos = closeParen + 1;
      }
      return out;
    }

    function replaceLinks(str) {
      if (str.indexOf('](') === -1) return str;
      var parenMap = buildParenMap(str);
      var out = '';
      var pos = 0;
      while (pos < str.length) {
        var firstOpen = str.indexOf('[', pos);
        if (firstOpen === -1) {
          out += str.slice(pos);
          break;
        }
        var closeBracket = str.indexOf(']', firstOpen + 1);
        if (closeBracket === -1) {
          out += str.slice(pos);
          break;
        }
        var openBracket = str.lastIndexOf('[', closeBracket - 1);
        if (closeBracket === openBracket + 1 || str.charAt(closeBracket + 1) !== '(') {
          out += str.slice(pos, closeBracket + 1);
          pos = closeBracket + 1;
          continue;
        }
        var closeParen = parenMap[closeBracket + 1];
        if (closeParen === 0) {
          out += str.slice(pos, closeBracket + 1);
          pos = closeBracket + 1;
          continue;
        }
        out += str.slice(pos, openBracket);
        var label = str.slice(openBracket + 1, closeBracket);
        var safe = sanitizeUrl(restoreRaw(str.slice(closeBracket + 2, closeParen)));
        var labelHtml = formatEmphasis(escapeHtml(label));
        if (!safe) {
          out += stash(labelHtml, label);
        } else {
          var attrs = safe.charAt(0) === '#' ? '' : ' target="_blank" rel="noopener noreferrer"';
          out += stash('<a href="' + escapeHtml(safe) + '"' + attrs + '>' + labelHtml + '</a>', label);
        }
        pos = closeParen + 1;
      }
      return out;
    }

    text = replaceImages(text);
    text = replaceLinks(text);

    text = formatEmphasis(escapeHtml(text));
    for (var pass = 0; pass < 2; pass++) {
      if (text.indexOf('\u0000TOK') === -1) break;
      text = text.replace(/\u0000TOK(\d+)\u0000/g, function (_, idx) { return htmlTokens[Number(idx)]; });
    }
    return text;
  }

  function splitSlides(text) {
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var slides = [];
    var startLine = 0;
    var fence = null;

    function pushRange(from, to) {
      var chunk = lines.slice(from, to + 1).join('\n');
      if (chunk.trim() !== '') slides.push({ markdown: chunk, startLine: from, endLine: to });
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (fence) {
        if (new RegExp('^\\s*`{' + fence.length + ',}\\s*$').test(line)) fence = null;
        continue;
      }
      var openMatch = line.match(FENCE_OPEN_RE);
      if (openMatch) {
        fence = openMatch[1];
      } else if (line.trim() === '---') {
        pushRange(startLine, i - 1);
        startLine = i + 1;
      }
    }
    pushRange(startLine, lines.length - 1);
    return slides;
  }

  var FENCE_OPEN_RE = /^\s*(`{3,})(?!`)([^`]*)$/;
  var HEADING_RE = /^(#{1,3})(?:\s+(.*))?$/;
  var QUOTE_RE = /^\s*>\s?(.*)$/;
  var UL_RE = /^\s*[-*]\s+(.*)$/;
  var OL_RE = /^\s*\d+\.\s+(.*)$/;

  function isBlockStart(line) {
    return FENCE_OPEN_RE.test(line) || HEADING_RE.test(line) || QUOTE_RE.test(line) ||
      UL_RE.test(line) || OL_RE.test(line);
  }

  function renderMarkdown(md) {
    var lines = String(md == null ? '' : md).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var i = 0;

    while (i < lines.length) {
      var startIdx = i;
      var line = lines[i];
      if (line.trim() === '') { i++; continue; }

      var fenceMatch = FENCE_OPEN_RE.exec(line);
      if (fenceMatch) {
        var closeRe = new RegExp('^\\s*`{' + fenceMatch[1].length + ',}\\s*$');
        var codeLines = [];
        for (i++; i < lines.length && !closeRe.test(lines[i]); i++) codeLines.push(lines[i]);
        if (i < lines.length) i++;
        out.push('<pre><code>' + escapeHtml(codeLines.join('\n')) + '</code></pre>');
        continue;
      }

      var headingMatch = HEADING_RE.exec(line);
      if (headingMatch) {
        var lvl = headingMatch[1].length;
        var headingText = headingMatch[2] ? headingMatch[2].trim() : '';
        out.push('<h' + lvl + '>' + parseInline(headingText) + '</h' + lvl + '>');
        i++;
        continue;
      }

      if (QUOTE_RE.test(line)) {
        var quoteLines = [];
        for (; i < lines.length && QUOTE_RE.test(lines[i]); i++) {
          quoteLines.push(parseInline(QUOTE_RE.exec(lines[i])[1]));
        }
        out.push('<blockquote><p>' + quoteLines.join('<br>') + '</p></blockquote>');
        continue;
      }

      if (UL_RE.test(line)) {
        var ulItems = [];
        for (; i < lines.length && UL_RE.test(lines[i]); i++) {
          ulItems.push('<li>' + parseInline(UL_RE.exec(lines[i])[1]) + '</li>');
        }
        out.push('<ul>' + ulItems.join('') + '</ul>');
        continue;
      }

      if (OL_RE.test(line)) {
        var olItems = [];
        for (; i < lines.length && OL_RE.test(lines[i]); i++) {
          olItems.push('<li>' + parseInline(OL_RE.exec(lines[i])[1]) + '</li>');
        }
        out.push('<ol>' + olItems.join('') + '</ol>');
        continue;
      }

      var paraLines = [];
      for (; i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i]); i++) {
        paraLines.push(parseInline(lines[i].trim()));
      }
      if (paraLines.length > 0) out.push('<p>' + paraLines.join(' ') + '</p>');

      if (i <= startIdx) {
        out.push('<p>' + parseInline(lines[startIdx].trim()) + '</p>');
        i = startIdx + 1;
      }
    }
    return out.join('\n');
  }

  function parseSlides(text) {
    return splitSlides(text).map(function (slide) {
      return {
        markdown: slide.markdown,
        html: renderMarkdown(slide.markdown),
        startLine: slide.startLine,
        endLine: slide.endLine
      };
    });
  }

  window.TrioMarkdown = {
    escapeHtml: escapeHtml,
    sanitizeUrl: sanitizeUrl,
    splitSlides: splitSlides,
    renderMarkdown: renderMarkdown,
    parseSlides: parseSlides
  };
})();
