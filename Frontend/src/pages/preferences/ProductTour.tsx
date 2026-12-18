import { useEffect } from 'react'
import { driver, type DriveStep } from 'driver.js'
import 'driver.js/dist/driver.css'
import { useQueryClient } from '@tanstack/react-query'
import { useAppSelector } from '../../store'

const features = [
  ['Overview', 'See your focus time, recent activity and progress here.'],
  [
    'Kanban',
    'Create a workspace with the plus button, then add tasks and move them across the board. Start a task to track focus time.',
  ],
  ['Calendar', 'Schedule tasks and see what’s coming up by day, week or month.'],
  ['Notes', 'Keep ideas and learning resources together in folders and topics.'],
  ['Session', 'Review your focus sessions and see where you spent your time.'],
]

export function ProductTour() {
  const cache = useQueryClient()
  const id = useAppSelector((s) => s.auth.user?.id)
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 767px)').matches
    const steps: DriveStep[] = mobile
      ? [
          { popover: { title: 'Overview', description: features[0][1] } },
          {
            element: '[aria-label="Open sidebar"]',
            popover: {
              title: 'Find your tools',
              description:
                'Open this menu to create a workspace, move tasks on Kanban, plan your week in Calendar, organize Notes and review focus time in Session.',
            },
          },
        ]
      : features.map(([title, description]) => ({
          element: '[data-tour="' + title + '"]',
          popover: { title, description, side: 'right' },
        }))
    steps.splice(1, 0, {
      element: '[aria-label="Open profile menu"]',
      popover: {
        title: 'Start your day',
        description:
          'Switch on your day here to enable task timers. End it to pause your task and see a summary. You can also edit Preferences here.',
      },
    })
    const tour = driver({
      steps,
      showProgress: true,
      disableActiveInteraction: true,
      stagePadding: 5,
      stageRadius: 8,
      popoverClass: 'orbito-tour',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Got it',
      onDestroyed: () =>
        cache.setQueryData(['preferences', id], (old?: object) => old && { ...old, firstCompletion: false }),
    })
    const frame = requestAnimationFrame(() => tour.drive())
    return () => {
      cancelAnimationFrame(frame)
      if (tour.isActive()) tour.destroy()
    }
  }, [cache, id])
  return null
}
