import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { motion } from 'framer-motion'
import AppleButton from '@/components/ui/AppleButton'
import AppleInput from '@/components/ui/AppleInput'

interface LoginForm {
  username: string
  password: string
}

const ease = [0.25, 0.1, 0.25, 1] as const

export default function Login() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginForm>()

  const onSubmit = async (data: LoginForm) => {
    setError('')
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      navigate('/', { replace: true })
    } else {
      setError('Invalid username or password.')
    }
  }

  return (
    <div className="min-h-screen ambient-dark flex items-center justify-center px-4">
      {/* Atmospheric depth — large soft orbs layered over .ambient-dark */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="absolute top-[10%] left-[15%] w-[700px] h-[600px] rounded-full bg-apple-blue/[0.07] blur-[140px]" />
        <div className="absolute bottom-[15%] right-[10%] w-[600px] h-[500px] rounded-full bg-purple-600/[0.05] blur-[120px]" />
        <div className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 w-[400px] h-[300px] rounded-full bg-apple-blue/[0.03] blur-[80px]" />
      </div>

      <div className="w-full max-w-[400px] relative">
        {/* App icon + branding */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease }}
          className="flex flex-col items-center mb-9"
        >
          {/* iOS-style app icon */}
          <div
            className="w-[72px] h-[72px] rounded-[18px] flex items-center justify-center mb-5"
            style={{
              background: 'linear-gradient(160deg, #1a7fe8 0%, #0055b8 100%)',
              boxShadow:
                '0 12px 40px rgba(0,102,204,0.55), 0 0 0 1px rgba(255,255,255,0.12), inset 0 1px 0 rgba(255,255,255,0.25)',
            }}
          >
            <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden>
              <rect x="5" y="22" width="6" height="12" rx="2" fill="white" fillOpacity="0.85" />
              <rect x="14" y="14" width="6" height="20" rx="2" fill="white" />
              <rect x="23" y="8" width="6" height="26" rx="2" fill="white" fillOpacity="0.7" />
              <path
                d="M8 18 L17 11 L26 5"
                stroke="white"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.45"
              />
            </svg>
          </div>

          <h1 className="font-display text-white text-[34px] font-semibold leading-tight tracking-[-0.374px]">
            Budget Tracker
          </h1>
          <p className="text-body-apple text-white/40 mt-1.5 tracking-[-0.374px]">
            Know where your money goes
          </p>
        </motion.div>

        {/* Login card */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease, delay: 0.1 }}
          className="glass-dark rounded-xl overflow-hidden"
          style={{
            boxShadow:
              '0 40px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08), inset 0 1px 0 rgba(255,255,255,0.12)',
          }}
        >
          {/* Top-edge light catch */}
          <div className="h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div className="p-8">
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
              <AppleInput
                type="text"
                variant="dark"
                placeholder="Username"
                autoComplete="username"
                autoFocus
                {...register('username', { required: true })}
              />
              <AppleInput
                type="password"
                variant="dark"
                placeholder="Password"
                autoComplete="current-password"
                {...register('password', { required: true })}
              />

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-fine-print text-status-red text-center"
                >
                  {error}
                </motion.p>
              )}

              <AppleButton
                type="submit"
                size="lg"
                glow
                loading={isSubmitting}
                className="w-full mt-2"
                style={{
                  boxShadow:
                    '0 0 28px rgba(0,102,204,0.45), inset 0 1px 0 rgba(255,255,255,0.22)',
                }}
              >
                Sign in
              </AppleButton>
            </form>
          </div>
        </motion.div>

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.35 }}
          className="text-center text-fine-print text-white/25 mt-8 tracking-[-0.12px]"
        >
          Private — access restricted
        </motion.p>
      </div>
    </div>
  )
}
