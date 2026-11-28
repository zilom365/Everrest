import { ArrowDown, ArrowRight, ArrowUpRight, MapPin, QrCode, Sprout } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import SectionHeading from '../../components/ui/SectionHeading.jsx'
import CemeterySearchForm from '../../components/forms/CemeterySearchForm.jsx'

const steps = [
  { number: '01', title: 'Find their resting place', text: 'Search by name or cemetery and get a clearer sense of where to go.' },
  { number: '02', title: 'Arrive with confidence', text: 'Use a simple cemetery map to find the section and plot you need.' },
  { number: '03', title: 'Keep their story close', text: 'Visit a memorial and share the memories that make a life unforgettable.' },
]

export default function HomePage() {
  return (
    <>
      <section className="page-shell grid min-h-[650px] items-center gap-10 py-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-20">
        <div className="relative z-10 max-w-xl">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-sage/70 bg-sage-light/60 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-forest-soft">
            <Sprout size={15} /> A place for every story
          </p>
          <h1 className="font-display text-[3.45rem] leading-[1.02] tracking-[-0.05em] text-forest sm:text-7xl">
            Remember <span className="italic text-forest-soft">beautifully.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-stone sm:text-lg sm:leading-8">
            Find a resting place, revisit a memory, and celebrate the lives that stay with us.
          </p>
          <div className="mt-9">
            <p className="mb-3 text-sm font-semibold text-forest">Find someone you love</p>
            <CemeterySearchForm />
          </div>
          <a href="#find-a-loved-one" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-forest-soft hover:text-forest">
            Discover a more thoughtful way <ArrowDown size={16} />
          </a>
        </div>
        <div className="relative mx-auto w-full max-w-[570px] lg:ml-auto">
          <div className="absolute -left-5 -top-5 size-28 rounded-full border border-sage/70 sm:-left-8 sm:-top-8 sm:size-40" />
          <div className="relative aspect-[0.95] overflow-hidden rounded-[48%_48%_12px_12px] bg-sage-light sm:aspect-[0.92]">
            <img
              src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85"
              alt="Soft morning light settling over a quiet green landscape"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-forest-deep/45 via-transparent to-forest/5" />
            <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-paper/35 bg-paper/90 p-4 shadow-xl backdrop-blur sm:bottom-7 sm:left-7 sm:right-7 sm:p-5">
              <p className="font-display text-xl text-forest sm:text-2xl">A little closer, whenever you need.</p>
              <p className="mt-1.5 text-sm leading-5 text-stone">Find your way to a place, a person, and a memory.</p>
            </div>
          </div>
          <div className="absolute -bottom-5 -right-3 grid size-[72px] place-items-center rounded-full bg-sage-light text-forest shadow-lg sm:-bottom-6 sm:-right-5 sm:size-24">
            <Sprout size={30} strokeWidth={1.3} />
          </div>
        </div>
      </section>

      <section id="find-a-loved-one" className="scroll-mt-8 bg-forest py-16 text-paper sm:py-20">
        <div className="page-shell grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-14">
          <SectionHeading eyebrow="A gentler way to search" title="The journey to remember starts here." description="A name is a good place to begin. Search for a loved one and find the details that help make your visit meaningful." light />
          <div className="rounded-[28px] bg-paper p-5 text-forest sm:p-8">
            <p className="mb-4 text-sm font-semibold">Who are you hoping to find?</p>
            <CemeterySearchForm compact />
            <p className="mt-4 text-xs leading-5 text-stone">Search by a person’s name, cemetery, or location.</p>
          </div>
        </div>
      </section>

      <section id="cemetery-map" className="page-shell scroll-mt-8 py-20 sm:py-28">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div className="relative order-2 lg:order-1">
            <div className="aspect-[1.12] overflow-hidden rounded-[28px] bg-sage-light">
              <img
                src="https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=85"
                alt="A peaceful tree-lined path through a green garden"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
            <div className="absolute -bottom-6 -right-3 flex items-center gap-3 rounded-2xl bg-paper px-4 py-3 shadow-xl sm:-right-6 sm:px-5 sm:py-4">
              <span className="grid size-10 place-items-center rounded-full bg-sage-light text-forest"><MapPin size={19} /></span>
              <div><p className="text-sm font-semibold text-forest">Your way, made clearer</p><p className="mt-0.5 text-xs text-stone">A thoughtful visit starts here</p></div>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading eyebrow="Find your way" title="A quieter path to the right place." description="Cemetery maps can turn a difficult search into a more peaceful visit. See how sections and resting places fit together, and arrive knowing where to go." />
            <Button href="#how-it-works" variant="outline" className="mt-7">Explore how it works <ArrowRight size={16} /></Button>
          </div>
        </div>
      </section>

      <section className="bg-sage-light/65 py-20 sm:py-24">
        <div className="page-shell grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          <div>
            <SectionHeading eyebrow="A life, remembered" title="Stories that stay with us." description="A memorial can hold the details that made someone who they were: a photograph, a story, a note from a friend. A QR code can make those memories easier to find when you’re there." />
            <a href="#how-it-works" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-forest-soft">Discover QR memorials <ArrowUpRight size={16} /></a>
          </div>
          <div className="relative mx-auto w-full max-w-[480px]">
            <div className="absolute -right-5 top-7 size-24 rounded-full bg-sage/40 sm:-right-9 sm:size-36" />
            <div className="relative rounded-[30px] bg-paper p-6 shadow-[0_25px_70px_-40px_rgba(16,44,37,0.5)] sm:p-9">
              <div className="flex items-center gap-4 border-b border-stone-light pb-5">
                <div className="grid size-14 place-items-center rounded-2xl bg-forest text-sage-light"><QrCode size={27} strokeWidth={1.4} /></div>
                <div><p className="font-display text-2xl text-forest">A story at every scan</p><p className="mt-1 text-sm text-stone">A simple connection to a life well lived.</p></div>
              </div>
              <div className="mt-6 grid grid-cols-[1fr_auto] items-center gap-6">
                <p className="text-sm leading-6 text-stone">Photos, memories, and words from the people who knew them best.</p>
                <div className="grid size-[92px] grid-cols-5 grid-rows-5 gap-1 rounded-xl border border-stone-light p-2" aria-hidden="true">
                  {[1,1,1,0,1,1,0,1,1,0,1,1,1,0,1,0,1,0,1,1,1,0,1,1,1].map((filled, index) => <span key={index} className={`rounded-[2px] ${filled ? 'bg-forest' : 'bg-transparent'}`} />)}
                </div>
              </div>
              <div className="mt-6 rounded-2xl bg-ivory p-4">
                <p className="font-display text-xl text-forest">“She made every place feel like home.”</p>
                <p className="mt-2 text-xs font-medium text-stone">A memory shared with love</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page-shell py-20 sm:py-28">
        <div className="overflow-hidden rounded-[30px] bg-forest-deep">
          <div className="grid lg:grid-cols-[1fr_0.8fr]">
            <div className="p-8 sm:p-12 lg:p-16">
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-sage">Memory is a journey</p>
              <h2 className="max-w-lg font-display text-4xl leading-[1.12] tracking-[-0.035em] text-paper sm:text-5xl">Every life leaves a story worth carrying.</h2>
              <p className="mt-5 max-w-md text-base leading-7 text-paper/65">Some memories are grand. Others are the small, everyday things you never want to forget. EverRest gives them a place to live.</p>
              <Button href="#how-it-works" variant="light" className="mt-8">See how it works <ArrowRight size={16} /></Button>
            </div>
            <div className="relative min-h-[280px] lg:min-h-full">
              <img src="https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1100&q=85" alt="Golden evening light across a quiet meadow" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              <div className="absolute inset-0 bg-gradient-to-r from-forest-deep/60 via-forest-deep/10 to-transparent lg:bg-gradient-to-l lg:from-transparent lg:via-transparent lg:to-forest-deep/25" />
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-8 border-t border-forest/8 bg-paper py-20 sm:py-24">
        <div className="page-shell">
          <SectionHeading eyebrow="How EverRest works" title="A little guidance, every step of the way." description="From the first search to a moment of reflection, we make it easier to find your way and remember well." align="center" />
          <div className="mt-14 grid gap-8 md:grid-cols-3 md:gap-6">
            {steps.map((step) => (
              <article key={step.number} className="border-t border-sage pt-5">
                <p className="font-display text-3xl text-sage">{step.number}</p>
                <h3 className="mt-6 font-display text-2xl text-forest">{step.title}</h3>
                <p className="mt-3 max-w-sm text-sm leading-6 text-stone">{step.text}</p>
              </article>
            ))}
          </div>
          <div className="mt-12 text-center"><Button to="/find">Start with a search <ArrowRight size={16} /></Button></div>
        </div>
      </section>
    </>
  )
}
