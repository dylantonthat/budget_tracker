import { motion, type HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'

const ease = [0.25, 0.1, 0.25, 1] as const

interface PageEnterProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  delay?: number
}

export function PageEnter({ children, delay = 0, className = '', ...props }: PageEnterProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease, delay }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

interface FadeInViewProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  delay?: number
}

export function FadeInView({ children, delay = 0, className = '', ...props }: FadeInViewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, ease, delay }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

interface StaggerChildrenProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  className?: string
}

const staggerItem = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
}

export function StaggerChildren({ children, className = '', ...props }: StaggerChildrenProps) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
      transition={{ staggerChildren: 0.08 }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={staggerItem}
      transition={{ duration: 0.45, ease }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface ScalePressProps extends HTMLMotionProps<'div'> {
  children: ReactNode
}

export function ScalePress({ children, className = '', ...props }: ScalePressProps) {
  return (
    <motion.div whileTap={{ scale: 0.97 }} className={className} {...props}>
      {children}
    </motion.div>
  )
}
