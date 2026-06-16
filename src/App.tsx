import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom'
import { TreePine, FileInput, BarChart3 } from 'lucide-react'
import EntryPage from '@/pages/EntryPage'
import ReviewPage from '@/pages/ReviewPage'

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        {/* 顶部导航 */}
        <nav className="bg-gradient-to-r from-amber-700 to-amber-800 shadow-lg">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <TreePine className="w-8 h-8 text-amber-100" />
                <span className="text-xl font-bold text-white">
                  开板流向复盘
                </span>
              </div>
              <div className="flex gap-1">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                      isActive
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-100 hover:bg-amber-600/50 hover:text-white'
                    }`
                  }
                >
                  <FileInput className="w-5 h-5" />
                  录入
                </NavLink>
                <NavLink
                  to="/review"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                      isActive
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-100 hover:bg-amber-600/50 hover:text-white'
                    }`
                  }
                >
                  <BarChart3 className="w-5 h-5" />
                  复盘
                </NavLink>
              </div>
            </div>
          </div>
        </nav>

        {/* 页面内容 */}
        <Routes>
          <Route path="/" element={<EntryPage />} />
          <Route path="/review" element={<ReviewPage />} />
        </Routes>
      </div>
    </Router>
  )
}
