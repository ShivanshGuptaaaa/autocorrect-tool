// ─── CONFIG ───────────────────────────────────────────────────────────────────
const GEMINI_API_KEY = "Your API KEY"; // 🔑 Paste your Gemini API key here
// ──────────────────────────────────────────────────────────────────────────────

const examples = {
  1: "I am writting to infrom you that the metting has been schedled for Wednessday. Pleese confrim your attendence as soon as posible.",
  2: "The expriment was conduted to analize the efects of temprature on the growht of bactria in difrent enviroments.",
  3: "Haveing an amzing wekkend with freinds! The wether is beatiful and we are enjoing evry momment togehter."
};

let corrections = {};
let originalText = '';

function loadExample(n) {
  document.getElementById('input-text').value = examples[n];
}

async function checkSpelling() {
  const text = document.getElementById('input-text').value.trim();
  if (!text) { showToast('Please enter some text first!'); return; }

  if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_API_KEY_HERE") {
    showToast('Please add your Gemini API key in autocorrect.js!');
    return;
  }

  originalText = text;
  corrections = {};

  document.getElementById('loading').style.display = 'block';
  document.getElementById('output-area').style.display = 'none';

  try {
    const prompt = `You are a spell checker. Analyze the text below and find ALL misspelled words only (not grammar issues). 
Return ONLY valid JSON in this exact format, no extra text:
{
  "misspelledWords": [
    { "wrong": "recieved", "suggestions": ["received", "receiver"] },
    { "wrong": "mesage", "suggestions": ["message", "massage"] }
  ]
}
If no errors, return: { "misspelledWords": [] }

TEXT: "${text.replace(/"/g, '\\"')}"`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      }
    );
    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    let raw = data.candidates[0].content.parts[0].text;
    raw = raw.replace(/```json|```/g, '').trim();
    const result = JSON.parse(raw);
    displayResults(text, result.misspelledWords || []);
  } catch (e) {
    showToast('Error: ' + (e.message || 'Please check your API key.'));
    console.error(e);
  }

  document.getElementById('loading').style.display = 'none';
}

function displayResults(text, errors) {
  document.getElementById('output-area').style.display = 'block';
  document.getElementById('corrected-output').style.display = 'none';
  corrections = {};

  const wordCount = text.split(/\s+/).filter(Boolean).length;
  document.getElementById('stats-row').innerHTML = `
    <div class="stat"><div class="stat-num">${wordCount}</div><div class="stat-label">Total Words</div></div>
    <div class="stat"><div class="stat-num" style="color:${errors.length ? '#dc2626' : '#16a34a'}">${errors.length}</div><div class="stat-label">Errors Found</div></div>
    <div class="stat"><div class="stat-num">${wordCount - errors.length}</div><div class="stat-label">Correct Words</div></div>
  `;

  let highlighted = text;
  if (errors.length > 0) {
    errors.forEach(e => {
      corrections[e.wrong] = e.suggestions[0];
      const regex = new RegExp(`\\b${escapeRegex(e.wrong)}\\b`, 'gi');
      highlighted = highlighted.replace(regex, match =>
        `<span class="misspelled" title="Click to fix: ${e.suggestions[0]}">${match}</span>`
      );
    });
  }
  document.getElementById('highlighted-text').innerHTML = highlighted || text;

  const list = document.getElementById('corrections-list');
  if (errors.length === 0) {
    list.innerHTML = `<div class="no-errors">🎉 No spelling errors found! Your text looks great.</div>`;
  } else {
    list.innerHTML = errors.map(e => `
      <div class="correction-item" id="item-${e.wrong}">
        <span class="wrong-word">${e.wrong}</span>
        <span class="arrow">→</span>
        <div class="suggestions">
          ${e.suggestions.map((s, i) =>
      `<button class="btn-sm" onclick="applySingle('${e.wrong}','${s}')">${i === 0 ? '✓ ' : ''}${s}</button>`
    ).join('')}
          <button class="btn-sm btn-ignore" onclick="ignoreWord('${e.wrong}')">Ignore</button>
        </div>
      </div>
    `).join('');

    document.getElementById('corrected-output').style.display = 'block';
    applyAllCorrections();
  }
}

function applySingle(wrong, correct) {
  corrections[wrong] = correct;
  applyAllCorrections();
  showToast(`"${wrong}" → "${correct}" applied!`);
  const item = document.getElementById('item-' + wrong);
  if (item) item.style.opacity = '0.4';
}

function ignoreWord(word) {
  delete corrections[word];
  const item = document.getElementById('item-' + word);
  if (item) item.style.opacity = '0.4';
  applyAllCorrections();
}

function applyAllCorrections() {
  let corrected = originalText;
  let hasFix = false;
  Object.entries(corrections).forEach(([wrong, correct]) => {
    const regex = new RegExp(`\\b${escapeRegex(wrong)}\\b`, 'gi');
    corrected = corrected.replace(regex, match => {
      hasFix = true;
      if (match[0] === match[0].toUpperCase()) return correct.charAt(0).toUpperCase() + correct.slice(1);
      return correct;
    });
  });

  const highlighted = hasFix ? corrected.replace(
    new RegExp(Object.values(corrections).map(escapeRegex).join('|'), 'gi'),
    m => `<span class="corrected-word">${m}</span>`
  ) : corrected;

  document.getElementById('corrected-text').innerHTML = highlighted;
  document.getElementById('corrected-output').style.display = 'block';
}

function copyText() {
  const text = document.getElementById('corrected-text').innerText;
  navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard!'));
}

function clearAll() {
  document.getElementById('input-text').value = '';
  document.getElementById('output-area').style.display = 'none';
  corrections = {};
}

function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}
