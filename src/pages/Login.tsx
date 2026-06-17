import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import AppleButton from '@/components/ui/AppleButton'
import AppleInput from '@/components/ui/AppleInput'
import { FadeInView, PageEnter } from '@/components/ui/motion'

interface LoginForm {
  username: string
  password: string
}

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
      <div className="w-full max-w-[400px]">
        <FadeInView>
          <div className="text-center mb-10">
            <p className="font-display text-white text-display-lg font-semibold tracking-tight">
              Budget
            </p>
            <p className="text-body-apple text-white/50 mt-1">Your personal finance dashboard</p>
          </div>
        </FadeInView>

        <PageEnter delay={0.1}>
          <div className="glass-dark rounded-xl p-8">
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
              <AppleInput
                label="Username"
                type="text"
                variant="dark"
                autoComplete="username"
                autoFocus
                {...register('username', { required: true })}
              />
              <AppleInput
                label="Password"
                type="password"
                variant="dark"
                autoComplete="current-password"
                {...register('password', { required: true })}
              />

              {error && (
                <p className="text-fine-print text-status-red text-center">{error}</p>
              )}

              <AppleButton
                type="submit"
                size="lg"
                glow
                loading={isSubmitting}
                className="w-full mt-2"
              >
                Sign in
              </AppleButton>
            </form>
          </div>
        </PageEnter>

        <FadeInView delay={0.25}>
          <p className="text-center text-fine-print text-white/40 mt-8">
            Private — access restricted
          </p>
        </FadeInView>
      </div>
    </div>
  )
}
