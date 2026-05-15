import { OpdRegistrationForm } from '@/components/opd/opd-registration-form'
import React from 'react'

const Reg = () => {
  return (
    <div className='p-4'>
      <section className="rounded-2xl bg-background p-6 shadow-sm md:p-8">
					<div className="mb-6 flex items-start justify-between gap-4">
						<div>
							<h1 className="text-2xl font-semibold">OPD Registration</h1>
							<p className="mt-2 text-sm text-neutral-600">
								Register a new patient and add them to today&apos;s OPD queue.
							</p>
						</div>

						
					</div>

					<OpdRegistrationForm />
				</section>

    </div>
  )
}

export default Reg