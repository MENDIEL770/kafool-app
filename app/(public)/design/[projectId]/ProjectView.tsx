'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Image from 'next/image'
import { X, Play } from 'lucide-react'
import { getVideoEmbed } from '@/lib/media'

export interface Project {
  id: string
  image_url: string
  label?: string | null
  title?: string | null
  slug?: string | null
  description?: string | null
  video_url?: string | null
  project_images?: string[] | null
}

export default function ProjectView({ project, title }: { project: Project; title: string }) {
  const [lightbox, setLightbox] = useState<string | null>(null)
  const [playVideo, setPlayVideo] = useState(false)

  const videoEmbed = useMemo(
    () => (project.video_url ? getVideoEmbed(project.video_url) : null),
    [project.video_url]
  )

  // Cover first, then the rest of the project images (deduped).
  const images = useMemo(() => {
    const extra = (project.project_images ?? []).filter(Boolean)
    return [project.image_url, ...new Set(extra.filter(u => u !== project.image_url))]
  }, [project.image_url, project.project_images])

  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!lightbox) return
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLightbox(null) }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus({ preventScroll: true })
    }
  }, [lightbox])

  return (
    <>
      {videoEmbed && (
        <div className="pj-video">
          {playVideo ? (
            <iframe
              src={`${videoEmbed}${videoEmbed.includes('?') ? '&' : '?'}autoplay=1`}
              allowFullScreen
              allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope"
              title="וידאו הפרויקט"
            />
          ) : (
            <button type="button" onClick={() => setPlayVideo(true)} aria-label="נגן וידאו">
              <Image src={project.image_url} alt="" fill sizes="(max-width: 1080px) 100vw, 1032px" style={{ objectFit: 'cover' }} />
              <span><Play size={30} fill="currentColor" aria-hidden="true" /></span>
            </button>
          )}
        </div>
      )}

      <div className={'pj-g n' + Math.min(images.length, 3)}>
        {images.map((url, i) => (
          <button type="button" key={url} onClick={() => setLightbox(url)} aria-label={`הגדלת תמונה ${i + 1} מתוך ${images.length}`}>
            {/* Real proportions are unknown until it loads; height:auto then takes over */}
            <Image src={url} alt={`${title}, תמונה ${i + 1}`} width={600} height={750} loading={i < 2 ? 'eager' : 'lazy'} sizes={images.length === 1 ? '(max-width: 760px) 100vw, 720px' : '(max-width: 760px) 100vw, 510px'} />
          </button>
        ))}
      </div>

      {lightbox && (
        <div className="lb" role="dialog" aria-modal="true" aria-label={title}>
          <div className="lb-bg" onClick={() => setLightbox(null)} />
          <button ref={closeRef} type="button" className="lb-x" onClick={() => setLightbox(null)} aria-label="סגירה"><X aria-hidden="true" /></button>
          <div className="lb-p"><div className="lb-im pj-lb">
            <Image src={lightbox} alt={title} width={1600} height={1600} sizes="(max-width: 960px) 100vw, 960px" />
          </div></div>
        </div>
      )}
    </>
  )
}
