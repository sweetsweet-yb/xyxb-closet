import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './style.css'

class AppErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Closet page error', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <main className="fatal-error"><div><span className="eyebrow">SNOWBAO CLOSET</span><h1>页面刚刚绊了一下。</h1><p>你的衣物和照片没有被删除。请重新加载页面；如果问题再次出现，可以把浏览器控制台里的错误发给小阳宝。</p><button className="btn primary" onClick={() => window.location.reload()}>重新加载</button></div></main>
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>)
