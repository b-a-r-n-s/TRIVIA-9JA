import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './motion-polish.css'
import './auth-profile.css'
import './friend-challenge.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
