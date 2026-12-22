/** Tools on the About page, by area, in the order they show. */
export const stack: [area: string, tools: string[]][] = [
  ['Evals and tracing', ['Arize Phoenix', 'DeepEval', 'Ragas']],
  ['Agents', ['LangGraph', 'LangChain']],
  ['Models', ['OpenAI', 'DeepSeek', 'Ollama', 'Qwen3', 'Gemma 3']],
  ['Data', ['Qdrant', 'PostgreSQL', 'Redis']],
  ['Web apps', ['FastAPI', 'Pydantic', 'Celery']],
  ['Classical ML', ['XGBoost', 'scikit-learn']],
];
