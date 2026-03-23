/**
 * AI自動批改 + 成績寫入系統（Google Apps Script Web App）
 *
 * 功能：
 * 1. 顯示前端表單
 * 2. 依評分規準進行自動批改（規則式 + 可選 Gemini API）
 * 3. 將學生資料、作答內容、分數與評語寫入 Google Sheet
 * 4. 讀取最新紀錄顯示於前端
 *
 * 使用前請先設定：
 * - SHEET_ID：Google 試算表 ID
 * - SHEET_NAME：工作表名稱
 * - 可選：在 Apps Script 專案設定 > Script Properties 中設定 GEMINI_API_KEY
 */

const SHEET_ID = '請改成你的 Google Sheet ID';
const SHEET_NAME = '成績資料';
const HEADER = [
  '時間戳記',
  '學號',
  '姓名',
  '題目',
  '作答內容',
  '國文',
  '英文',
  '數學',
  'AI分數',
  'AI評語',
  '批改模式'
];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('AI 自動批改 + 成績寫入系統')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getConfig() {
  return {
    title: 'AI 自動批改 + 成績寫入系統',
    rubric: {
      maxScore: 100,
      dimensions: [
        '是否切題',
        '內容完整度',
        '邏輯與條理',
        '例證或說明',
        '語句表達'
      ]
    }
  };
}

function submitAndGrade(formData) {
  validateFormData_(formData);
  ensureSheet_();

  const result = gradeAnswer_(formData);
  const row = [
    new Date(),
    formData.studentId,
    formData.name,
    formData.prompt,
    formData.answer,
    Number(formData.chinese || 0),
    Number(formData.english || 0),
    Number(formData.math || 0),
    result.score,
    result.feedback,
    result.mode
  ];

  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  sheet.appendRow(row);

  return {
    ok: true,
    message: '資料已成功寫入 Google Sheet',
    grading: result,
    latestRows: getLatestRows(10)
  };
}

function getLatestRows(limit) {
  ensureSheet_();
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const rows = values.slice(1).reverse().slice(0, limit || 10).map(function(row) {
    return {
      timestamp: formatDate_(row[0]),
      studentId: row[1],
      name: row[2],
      prompt: row[3],
      answer: row[4],
      chinese: row[5],
      english: row[6],
      math: row[7],
      aiScore: row[8],
      aiFeedback: row[9],
      mode: row[10]
    };
  });

  return rows;
}

function validateFormData_(formData) {
  if (!formData) throw new Error('未收到表單資料');
  if (!formData.studentId) throw new Error('請輸入學號');
  if (!formData.name) throw new Error('請輸入姓名');
  if (!formData.prompt) throw new Error('請輸入題目');
  if (!formData.answer) throw new Error('請輸入作答內容');
}

function ensureSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADER);
    sheet.getRange(1, 1, 1, HEADER.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
}

function gradeAnswer_(formData) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (apiKey) {
    try {
      return gradeWithGemini_(formData, apiKey);
    } catch (error) {
      Logger.log('Gemini 批改失敗，改用規則式批改：' + error.message);
    }
  }
  return gradeWithRules_(formData);
}

function gradeWithRules_(formData) {
  const answer = String(formData.answer || '').trim();
  const prompt = String(formData.prompt || '').trim();

  const length = answer.length;
  const paragraphCount = answer.split(/\n+/).filter(String).length;
  const sentenceCount = answer.split(/[。！？!?；;\.]/).filter(function(s) {
    return s.trim();
  }).length;
  const hasPromptKeyword = prompt.length >= 2 && answer.indexOf(prompt.slice(0, 2)) !== -1;
  const hasExamples = /(例如|比如|像是|案例|舉例|例如說)/.test(answer);
  const hasConclusion = /(總之|因此|所以|綜合以上|總結|由此可知)/.test(answer);

  let score = 40;
  if (length >= 80) score += 10;
  if (length >= 150) score += 10;
  if (length >= 250) score += 10;
  if (paragraphCount >= 2) score += 8;
  if (sentenceCount >= 4) score += 8;
  if (hasPromptKeyword) score += 5;
  if (hasExamples) score += 5;
  if (hasConclusion) score += 4;

  score = Math.min(100, Math.max(0, score));

  const strengths = [];
  const improvements = [];

  if (length >= 150) {
    strengths.push('內容篇幅足夠');
  } else {
    improvements.push('篇幅可再增加，讓論述更完整');
  }

  if (paragraphCount >= 2) {
    strengths.push('有基本段落結構');
  } else {
    improvements.push('建議分段書寫，讓結構更清楚');
  }

  if (hasExamples) {
    strengths.push('有使用例子或說明輔助論述');
  } else {
    improvements.push('可加入例子或案例，提高說服力');
  }

  if (hasConclusion) {
    strengths.push('有收束與總結');
  } else {
    improvements.push('結尾可補上總結，使文章更完整');
  }

  if (!hasPromptKeyword) {
    improvements.push('可更明確回應題目關鍵字，提升切題度');
  }

  const feedback = [
    '【系統自動批改結果】',
    '優點：' + (strengths.length ? strengths.join('、') : '已有基本作答內容。'),
    '建議：' + (improvements.length ? improvements.join('、') : '表現完整，可再精煉文字表達。')
  ].join('\n');

  return {
    score: score,
    feedback: feedback,
    mode: '規則式批改'
  };
}

function gradeWithGemini_(formData, apiKey) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
  const rubric = [
    '請你扮演一位老師，根據以下評分規準批改學生答案。',
    '請回傳 JSON，格式如下：',
    '{"score":整數0到100,"feedback":"具體評語，至少80字"}',
    '評分規準：',
    '1. 是否切題',
    '2. 內容完整度',
    '3. 邏輯與條理',
    '4. 例證或說明',
    '5. 語句表達',
    '請務必只輸出 JSON，不要輸出 markdown。',
    '',
    '【學生資訊】',
    '學號：' + formData.studentId,
    '姓名：' + formData.name,
    '題目：' + formData.prompt,
    '作答：' + formData.answer
  ].join('\n');

  const payload = {
    contents: [
      {
        parts: [
          { text: rubric }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  };

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const code = response.getResponseCode();
  const text = response.getContentText();

  if (code < 200 || code >= 300) {
    throw new Error('Gemini API 錯誤：' + code + ' ' + text);
  }

  const data = JSON.parse(text);
  const outputText = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
  if (!outputText) {
    throw new Error('Gemini 回傳內容為空');
  }

  const parsed = JSON.parse(outputText);
  return {
    score: Number(parsed.score || 0),
    feedback: String(parsed.feedback || ''),
    mode: 'Gemini AI 批改'
  };
}

function formatDate_(value) {
  if (!value) return '';
  return Utilities.formatDate(new Date(value), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm:ss');
}
