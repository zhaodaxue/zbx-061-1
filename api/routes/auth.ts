import { Router, type Request, type Response } from 'express'

const router = Router()

router.post('/register', (req: Request, res: Response): void => {
  res.status(501).json({
    success: false,
    error: '注册功能尚未实现',
  })
})

router.post('/login', (req: Request, res: Response): void => {
  res.status(501).json({
    success: false,
    error: '登录功能尚未实现',
  })
})

router.post('/logout', (req: Request, res: Response): void => {
  res.status(501).json({
    success: false,
    error: '登出功能尚未实现',
  })
})

export default router
