// 模擬 Gemini 的學測出題回應（測試用，不影響正式功能）。
// 依提示詞判斷題型，回傳與真實 API 相同格式的 JSON 文字；刻意混入常見格式偏差：
// 答案寫成字母／數字字串、空格寫成 [ 1 ]、文意選填回報變化後的詞形、詞彙題有一題壞掉。
(function (root) {
  function fillPassage(words) {
    // 以目標字逐句造一段（測機制用；第一個字回報成 -ed 詞形）
    const blanks = words.map((w, i) => i === 0 ? { word: w + "ed", form: w } : { word: w, form: w });
    const passage = words.map((w, i) => `Sentence ${i + 1} uses the word in context [[${i + 1}]] here.`).join(" ");
    return { passage, blanks };
  }
  function mockGemini(prompt) {
    if (/詞彙題/.test(prompt)) {
      const items = [
        ["observe", "Mr. Lin asked his students to ______ the birds in the park and write down what they saw.", "observe", ["scratch", "adore", "reverse"]],
        ["interpret", "Body language experts say that crossing your arms can be ______ as a sign that you do not want to talk.", "interpreted", ["tracked", "scratched", "reversed"]],
        ["stiff", "After sitting at his desk for six hours, Kevin's neck felt so ______ that he could hardly turn his head.", "stiff", ["meaningful", "automatic", "significant"]],
        ["adore", "Grandma has ______ her grandchildren since the day they were born.", "adored", ["interacted", "observed", "exhibited"]],
        ["exhibition", "The museum is holding a special ______ of photos that show how people greet each other.", "exhibition", ["gesture", "theory", "circumstance"]],
        ["glance", "When Amy saw her ex-boyfriend at the party, she ______ at him quickly and then looked away.", "glanced", ["tracked", "adored", "scratched"]],
        ["gesture", "The thumbs-up is a friendly ______ in many countries, but it is rude in some places.", "gesture", ["theory", "psychology", "consciousness"]],
        ["track", "Smartphone apps can now ______ how many steps you take every day.", "track", ["interpret", "adore", "glance"]],
        ["interact", "Students who ______ with classmates in group work often learn more than those who study alone.", "interact", ["observe", "scratch", "exhibit"]],
        ["significant", "Researchers found a ______ difference ______ between the two groups.", "significant", ["stiff", "theoretical", "fellow"]], // 兩個空格：應被剔除
      ];
      return JSON.stringify(items.map(([word, stem, answer, distractors]) => ({ word, stem, answer, distractors })));
    }
    if (/綜合測驗/.test(prompt)) {
      return JSON.stringify({
        passage: "Job interviews can be stressful, and many people forget that their bodies are talking too. [ 1 ] the words you say, interviewers pay close attention to how you sit, stand, and move. If you sit back with your arms crossed, the interviewer may think you are not interested. [ 2 ], if you lean forward a little and nod, you show that you are listening carefully. Eye contact is important [ 3 ].\n\nOf course, it is natural to feel nervous. [ 4 ] you notice your hands shaking, take a deep breath and relax your shoulders. [ 5 ], a warm, natural smile costs nothing but can leave a great first impression.",
        blanks: [
          { options: ["Instead of", "In case of", "Aside from", "Due to"], answer: "C" },
          { options: ["Moreover", "On the other hand", "As a result", "For instance"], answer: "B" },
          { options: ["at all", "at least", "after all", "as well"], answer: 3 },
          { options: ["Whenever", "Unless", "Although", "Until"], answer: "0" },
          { options: ["Worst of all", "Best of all", "In other words", "For example"], answer: 1 },
        ],
      });
    }
    if (/文意選填/.test(prompt)) {
      const m = prompt.match(/each used once\):\s*([^\n]+)\./);
      const words = m ? m[1].split(/,\s*/).map(s => s.trim()) : [];
      return JSON.stringify(fillPassage(words));
    }
    if (/篇章結構/.test(prompt)) {
      return JSON.stringify({
        passage: "Gestures are a powerful way to communicate, but they do not mean the same thing everywhere. [[1]] In the U.S., for example, the \"OK\" sign means that everything is fine. In Brazil, however, the same gesture is considered very rude. [[2]]\n\nEven a simple nod can cause confusion. In most countries, nodding your head up and down means \"yes.\" [[3]] Travelers who do not know this may think they have been given permission when they have actually been refused.\n\nBecause of these differences, it is wise to learn about local customs before visiting a foreign country. [[4]] After all, the goal of any gesture is to build understanding, not to cause trouble.",
        sentences: [
          "A gesture that is polite in one culture may be offensive in another.",
          "Using it there to praise a meal could easily upset your host.",
          "In Bulgaria and parts of Greece, however, the same movement means the reverse.",
          "When you are not sure, simply observe what the local people do and follow suit.",
        ],
      });
    }
    if (/閱讀測驗/.test(prompt)) {
      return JSON.stringify({
        passage: "How much of our message do we actually send with words? Many people believe that body language carries most of what we mean, and that words hardly matter at all.\n\nIn everyday conversations, however, words and body language usually agree, and words carry far more meaning than this popular belief suggests. Body language matters most when it does not match what a speaker says.\n\nStill, we are not always conscious of what our bodies are doing, yet other people notice it. A stiff smile or a quick glance at the clock can reveal boredom or worry.",
        questions: [
          { q: "What is the passage mainly about?", options: ["A popular belief about body language and its limits.", "How to hide one's feelings during a conversation.", "Why tone of voice matters more than body language.", "The history of research on facial expressions."], answer: "0" },
          { q: "According to the passage, when does body language matter most?", options: ["When a speaker talks very fast.", "When it does not match the speaker's words.", "When people talk on the phone.", "When people are close friends."], answer: "1" },
          { q: "In paragraph 3, the word \"reveal\" is closest in meaning to ______.", options: ["show", "hide", "change", "cause"], answer: "A" },
          { q: "What can be inferred from the last paragraph?", options: ["Most people hide their feelings well.", "Glancing at a clock is rude everywhere.", "Words matter more than body language in all situations.", "Our bodies may show feelings we do not mean to show."], answer: 3 },
        ],
      });
    }
    if (/混合題/.test(prompt)) {
      return JSON.stringify({
        title: "A Talk on Body Language",
        text: "Last week, our school invited body-language coach Ms. Grace Hu to give a talk. \"You can learn a lot about people at a glance,\" she began. The first volunteer kept scratching his neck and avoided eye contact. \"These are classic signs of nervousness,\" Ms. Hu explained. The second volunteer stood with her shoulders back and gestured with open palms. \"Open palms show honesty,\" said Ms. Hu. \"Moreover, standing tall makes you look and feel more confident. Always interpret body language in context.\"",
        multi: { q: "According to Ms. Hu, which of the following are signs of nervousness?", options: ["Scratching one's neck.", "Gesturing with open palms.", "Avoiding eye contact.", "Standing with shoulders back.", "Smiling at the audience."], answers: ["A", "C"] },
        fill: { items: [
          { sentence: "The first volunteer showed signs of ______.", answer: "nervousness" },
          { sentence: "Open palms are a sign of ______.", answer: "honesty" },
          { sentence: "Always interpret body language in ______.", answer: "context" },
        ] },
        short: { q: "According to Ms. Hu, what can standing tall do for a person?", answer: "It makes you look and feel more confident." },
      });
    }
    if (/中譯英/.test(prompt)) {
      return JSON.stringify([
        { zh: "研究顯示，在我們傳達的訊息中，肢體語言佔了很大的比例。", en: "Studies show that body language accounts for a large part of the messages we send.", keys: ["account for"] },
        { zh: "起初我沒有意識到自己的手勢，但看了老師的示範之後，我才明白它們的重要性。", en: "Initially, I was not conscious of my gestures, but after the teacher's demonstration, I realized their significance.", keys: ["initially", "conscious", "demonstration", "significance"] },
      ]);
    }
    return "{}";
  }
  root.mockGemini = mockGemini;
  if (typeof module !== "undefined") module.exports = { mockGemini };
})(typeof window !== "undefined" ? window : globalThis);
