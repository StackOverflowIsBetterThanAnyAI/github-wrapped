'use client'

import { useId, useRef } from 'react'
import { REPORT_DAYS } from '@/lib/config'

const DeleteData = () => {
    const dialog = useRef<HTMLDialogElement>(null)
    const id = useId()
    return (
        <>
            <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => dialog.current?.showModal()}
                className="inline-flex min-h-6 items-center underline underline-offset-2 hover:decoration-2"
            >
                Delete my data
            </button>
            <dialog
                ref={dialog}
                aria-labelledby={`${id}-title`}
                aria-describedby={`${id}-text`}
                className="m-auto w-full max-w-md rounded-lg border border-zinc-500 bg-background p-6 text-foreground backdrop:bg-black/60"
            >
                <div className="flex flex-col gap-4">
                    <h2 id={`${id}-title`} className="text-xl font-semibold">
                        Delete your data?
                    </h2>
                    <p id={`${id}-text`}>
                        Your report is removed from our server right away, a
                        running analysis is stopped, and you are signed out.
                        Without this, reports are deleted after {REPORT_DAYS}{' '}
                        days. You can sign in again at any time to calculate a
                        new one.
                    </p>
                    <div className="flex flex-wrap justify-end gap-3">
                        <button
                            type="button"
                            autoFocus
                            onClick={() => dialog.current?.close()}
                            className="min-h-11 rounded-lg border border-zinc-500 px-4 py-2 font-medium hover:bg-zinc-100 active:bg-zinc-200 dark:hover:bg-zinc-800 dark:active:bg-zinc-700"
                        >
                            Cancel
                        </button>
                        <form action="/api/auth/delete" method="post">
                            <button className="min-h-11 rounded-lg bg-red-700 px-4 py-2 font-medium text-white hover:bg-red-800 active:bg-red-900">
                                Delete my data
                            </button>
                        </form>
                    </div>
                </div>
            </dialog>
        </>
    )
}

export default DeleteData
