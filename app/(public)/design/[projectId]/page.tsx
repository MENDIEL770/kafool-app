import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getHiddenNavPages } from '@/lib/nav'
import SitePage, { Arrow } from '@/components/site/SitePage'
import { isUuid } from '@/lib/media'
import ProjectView, { type Project } from './ProjectView'

export const revalidate = 60 // ISR

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://kafool.com'

async function getProject(projectId: string): Promise<Project | null> {
  const supabase = await createClient()
  // Links use the slug when present, otherwise the uuid. Query the matching
  // column to avoid casting a non-uuid slug against the uuid `id` column.
  const query = supabase.from('portfolio_items').select('*').eq('is_published', true).limit(1)
  const { data } = isUuid(projectId)
    ? await query.eq('id', projectId)
    : await query.eq('slug', projectId)
  const row = data?.[0]
  return row ? (row as Project) : null
}

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }): Promise<Metadata> {
  const { projectId } = await params
  const project = await getProject(projectId)
  if (!project) return { title: 'תיק עבודות | Kafool' }
  const title = `${project.title || project.label || 'פרויקט'} | תיק עבודות Kafool`
  const description = project.description?.slice(0, 160) || 'עיצוב, מודעה וקמפיין שיצרנו ב-Kafool'
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/design/${project.slug || project.id}`,
      siteName: 'Kafool',
      images: [{ url: project.image_url, width: 1200, height: 630, alt: project.title || 'פרויקט' }],
      locale: 'he_IL',
      type: 'article',
    },
  }
}

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params

  // Whole portfolio hidden from the public site? send visitors home.
  const hidden = await getHiddenNavPages(await createClient())
  if (hidden.includes('design')) redirect('/')

  const project = await getProject(projectId)
  if (!project) notFound()

  const title = project.title || project.label || 'עבודת עיצוב'
  return (
    <SitePage current="/design" eyebrow={project.title && project.label ? project.label : 'תיק העבודות'} title={title} sub={project.description || undefined}
      heroExtra={<>
        <a className="pill btn white" href="#contact">רוצה עבודה כזו? דברו איתנו<Arrow /></a>
        <a className="pill btn soft" href="/design">לכל העבודות</a>
      </>}>
      <section className="band band-tint"><div className="sp-in tight">
        <ProjectView project={project} title={title} />
        <div className="sp-row mid"><a className="pill btn line" href="/design">חזרה לתיק העבודות</a></div>
      </div></section>
    </SitePage>
  )
}
