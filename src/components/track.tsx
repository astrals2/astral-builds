'use client'
import { useEffect } from 'react'
import { track } from './game-data'
export function Track({ event, subject }: { event: string; subject: string }) { useEffect(() => { track(event, subject) }, [event, subject]); return null }
