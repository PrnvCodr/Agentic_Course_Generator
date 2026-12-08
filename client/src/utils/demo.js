const authDomain = import.meta.env.VITE_AUTH0_DOMAIN
export const hasAuth = Boolean(
  authDomain && !authDomain.includes('YOUR_AUTH0') && !authDomain.includes('placeholder') &&
  import.meta.env.VITE_AUTH0_CLIENT_ID && import.meta.env.VITE_AUTH0_AUDIENCE
)

if (window.location.pathname === '/demo') sessionStorage.setItem('ttl_demo', '1')
export const isDemo = !hasAuth || sessionStorage.getItem('ttl_demo') === '1'
export const demoVideoUrl = 'https://youtu.be/jfREWvtd_DM'

export function leaveDemo() {
  sessionStorage.removeItem('ttl_demo')
  window.location.assign('/')
}

export function demoCourse(topic) {
  return {
    title: `${topic} · Sample course`,
    description: 'A sample curriculum for exploring lessons, quizzes, PDF export, and progress.',
    tags: ['Demo'],
    modules: [
      { title: 'Fundamentals', lessons: ['How to break down a new topic', 'Practice with an example'] },
      { title: 'Review', lessons: ['Check what you remember'] },
    ],
  }
}

export function demoLesson(title) {
  return {
    title, objectives: ['Break a topic into smaller questions', 'Check your recall'],
    content: [
      { type: 'heading', text: 'A simple way to learn' },
      { type: 'paragraph', text: 'Start with a small question, work through an example, then close your notes and explain the idea in your own words. This is a sample lesson for the demo.' },
      { type: 'code', language: 'javascript', text: 'const learningSteps = ["question", "example", "recall"];' },
      { type: 'video', query: 'Retrieval Practice: A video for Students', url: demoVideoUrl },
      { type: 'mcq', question: 'Which step practices recall?', options: ['Copy a paragraph', 'Explain from memory', 'Skip the example', 'Read a heading'], answer: 1, explanation: 'Explaining from memory helps reveal what you can retrieve without your notes.' },
    ],
  }
}
