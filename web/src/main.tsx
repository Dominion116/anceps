import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/source-serif-4/opsz.css'
import '@fontsource-variable/inter/opsz.css'
import '@fontsource-variable/geist-mono/index.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/app.css'
import { App } from './App'

const root = document.getElementById('root')
if (!root) throw new Error('The page is missing its #root element.')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
