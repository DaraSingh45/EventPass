import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { AuthProvider } from './context/AuthContext'
import App from './App'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/700.css'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* reducedMotion="user" turns animations off for people who ask their OS for less motion */}
        <MotionConfig reducedMotion="user">
          <App />
          <Toaster
            position="top-center"
            theme="dark"
            richColors
            toastOptions={{ style: { fontFamily: "'Figtree Variable', sans-serif", borderRadius: '14px' } }}
          />
        </MotionConfig>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
