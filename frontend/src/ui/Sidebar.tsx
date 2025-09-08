import React from 'react'

interface SidebarProps {
  currentPath: string
  onNavigate: (path: string) => void
}

export const Sidebar: React.FC<SidebarProps> = ({ currentPath, onNavigate }) => {
  const navItems = [
    { path: '/', label: 'Dashboard', icon: '📊' },
    { path: '/upload', label: 'Upload Template', icon: '📤' },
    { path: '/manual', label: 'Manual Entry', icon: '✏️' },
    { path: '/rag', label: 'RAG / QA', icon: '🤖' },
    { path: '/console', label: 'Processing Console', icon: '⚙️' },
    { path: '/settings', label: 'Settings', icon: '⚙️' },
    { path: '/logs', label: 'Logs', icon: '📋' },
  ]

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="dot" />
        GCC Extractor
      </div>
      <div className="sidebar-content">
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.path}
              className={`sidebar-nav-item ${currentPath === item.path ? 'active' : ''}`}
              onClick={() => onNavigate(item.path)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </aside>
  )
}
