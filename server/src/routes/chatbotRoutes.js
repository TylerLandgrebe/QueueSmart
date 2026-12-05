import express from 'express'
import { requireAuth, requireUser } from '../middleware/authMiddleware.js'
import {
    getQueue,
    getRecentlyServed,
    getUserActiveEntries,
    toActiveEntryView,
    toServedView
} from '../data/queueData.js'
import { services } from '../data/servicesData.js'

const router = express.Router()
const MAX_MESSAGE_LENGTH = 500

router.post('/', requireAuth, requireUser, (req, res) => {
    const message = req.body?.message
    if (typeof message !== 'string' || message.length > MAX_MESSAGE_LENGTH || !message.trim()) {
        return res.status(400).json({ error: 'Message must contain 1–500 characters' })
    }

    return res.json({ reply: answerQuestion(normalize(message), req.user.id) })
})

function normalize(text) {
    return text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? ''
}

function answerQuestion(question, userId) {
    const openServices = services.filter(service => service.isOpen)
    if (/\b(shortest|fastest|quickest|least busy|least wait)\b/.test(question)) {
        if (!openServices.length) return 'All service queues are currently closed.'

        const estimates = openServices.map(getQueue)
        const lowestWait = Math.min(...estimates.map(queue => queue.estimatedWaitMinutes))
        const names = estimates.filter(queue => queue.estimatedWaitMinutes === lowestWait)
            .map(queue => queue.name).join(', ')
        return `Shortest estimated wait right now: ${lowestWait} min (${names}).`
    }

    const service = services.find(({ id, name }) =>
        [id, name].some(label => ` ${question} `.includes(` ${normalize(label)} `))
    )
    if (/\b(my (position|wait|queue|place)|where am i|ahead of me|am i next|was i served)\b/.test(question)) {
        return describeMyQueues(userId, service)
    }
    if (service) {
        if (!service.isOpen) return `${service.name} is currently closed.`
        const { estimatedWaitMinutes } = getQueue(service)
        return `${service.name} is open. Estimated wait if you join now: ${estimatedWaitMinutes} min.`
    }
    if (/\b(open|available)\b/.test(question)) {
        if (!openServices.length) return 'All service queues are currently closed.'
        return `Open service queues: ${openServices.map(item => item.name).join(', ')}.`
    }
    if (/^(how long is the wait|how long until i m served|how long do i have to wait)$/.test(question)) {
        return describeMyQueues(userId)
    }
    return 'Try asking for your queue position, your estimated wait, open services, or the shortest wait.'
}

function describeMyQueues(userId, service) {
    const matchesService = entry => !service || entry.serviceId === service.id
    const active = getUserActiveEntries(userId).filter(matchesService).map(toActiveEntryView)
    const recentlyServed = getRecentlyServed(userId).filter(matchesService).map(toServedView)

    const replies = active.map(({ serviceName, position, estimatedWait }) =>
        position === 1
            ? `${serviceName}: you're #1 in line and next to be served.`
            : `${serviceName}: you're #${position} in line, with an estimated wait of ${estimatedWait} min.`
    )
    for (const { serviceName } of recentlyServed) {
        replies.push(`${serviceName}: you were recently served.`)
    }

    return replies.join('\n') || `You aren't currently waiting in ${service ? `the ${service.name} queue` : 'any queues'}.`
}

export default router
