import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/global.css'
import './styles/theater.css'

// 개발 환경에서만 검수 화면을 분리해 열고 학습 앱의 저장 상태를 시작하지 않는다.
const root = ReactDOM.createRoot(document.getElementById('root')!)
if (import.meta.env.DEV && window.location.pathname.replace(/\/+$/, '') === '/design-lab') {
  void import('./design-lab/DesignLab').then(({ default: DesignLab }) => {
    document.title = 'SoftKorea Design Lab'
    root.render(<React.StrictMode><DesignLab /></React.StrictMode>)
  })
} else {
  root.render(<React.StrictMode><App /></React.StrictMode>)
}
