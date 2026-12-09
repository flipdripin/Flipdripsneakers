import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { StoreProvider } from './context/StoreContext'
import App from './App'
import SmoothScroll from './components/SmoothScroll'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SmoothScroll>
        <StoreProvider>
          <App />
        </StoreProvider>
      </SmoothScroll>
    </BrowserRouter>
  </StrictMode>,
)
