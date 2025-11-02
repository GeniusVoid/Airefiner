import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const model = ai.models;

export const analyzeChapter = async (chapterText: string): Promise<string> => {
  const prompt = `
    Analyze the following story chapter. Provide a concise summary covering the plot, setting, main characters, tone, and genre. This analysis will be used as a reference to refine the chapter paragraph by paragraph for consistency and flow. Output the analysis as a clear, structured summary.

    --- CHAPTER ---
    ${chapterText}
    --- END CHAPTER ---
  `;
  
  try {
    const response = await model.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt
    });
    return response.text;
  } catch (error) {
    console.error("Error analyzing chapter:", error);
    throw new Error("Failed to analyze the chapter. Please check the console for details.");
  }
};

export const refineParagraph = async (paragraph: string, chapterAnalysis: string): Promise<string> => {
  const prompt = `
    **Context:** You are an expert editor refining a single paragraph within a larger story chapter. The goal is to enhance the writing, not to rewrite the story. Here is the overall analysis of the chapter for context:
    --- CHAPTER ANALYSIS ---
    ${chapterAnalysis}
    --- END ANALYSIS ---

    **Strict Rules:**
    1.  **DO NOT change the core meaning or events of the paragraph.** The original intent must be perfectly preserved.
    2.  **DO NOT alter the paragraph's sequence in the story.** You are only editing this single paragraph in isolation.
    3.  **DO NOT merge this paragraph with others or split it.** The structural integrity of the chapter's paragraphs must be maintained.
    4.  **DO NOT introduce new characters, plot points, or details** that contradict the chapter analysis.

    **Task:** With the above rules in mind, refine the following paragraph. Focus *only* on improving clarity, sentence structure, word choice, and overall impact. Output only the refined paragraph text, without any extra explanations or markdown.

    **Original Paragraph:**
    ---
    ${paragraph}
    ---

    **Refined Paragraph:**
  `;

  try {
    const response = await model.generateContent({
        model: 'gemini-2.5-pro',
        contents: prompt
    });
    return response.text.trim();
  } catch (error) {
    console.error(`Error refining paragraph: "${paragraph.substring(0, 50)}..."`, error);
    throw new Error("Failed to refine a paragraph. The process has been stopped.");
  }
};