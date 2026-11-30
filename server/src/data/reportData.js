import db from '../db/database.js'

const selectServices = db.prepare(`
    SELECT id, name, description, duration, priority
    FROM services
    WHERE (? IS NULL OR id = ?)
    ORDER BY name COLLATE NOCASE, id
`)

const selectParticipation = db.prepare(`
    SELECT
        e.entry_id AS entryId,
        u.user_id AS userId,
        u.email AS email,
        p.full_name AS fullName,
        q.service_id AS serviceId,
        s.name AS serviceName,
        s.duration AS estimatedServiceMinutes,
        e.priority AS priority,
        e.joined_at AS joinedAt,
        e.ended_at AS endedAt,
        CASE e.status WHEN 'canceled' THEN 'left' ELSE e.status END AS status,
        CASE
            WHEN e.status = 'served' AND e.ended_at >= e.joined_at
                THEN (e.ended_at - e.joined_at) / 60000.0
            ELSE NULL
        END AS waitMinutes
    FROM queue_entries e
    JOIN user_credentials u ON u.user_id = e.user_id AND u.role = 'user'
    LEFT JOIN user_profiles p ON p.user_id = u.user_id
    JOIN queues q ON q.queue_id = e.queue_id
    JOIN services s ON s.id = q.service_id
    WHERE (? IS NULL OR q.service_id = ?)
        AND (? IS NULL OR e.joined_at >= ?)
        AND (? IS NULL OR e.joined_at < ?)
    ORDER BY e.joined_at DESC, e.rowid DESC
`)

const selectServiceActivity = db.prepare(`
    SELECT
        s.id AS serviceId,
        COUNT(e.entry_id) AS participationCount,
        SUM(CASE WHEN e.status = 'waiting' THEN 1 ELSE 0 END) AS waitingCount,
        SUM(CASE WHEN e.status = 'served' THEN 1 ELSE 0 END) AS servedCount,
        SUM(CASE WHEN e.status = 'canceled' THEN 1 ELSE 0 END) AS leftCount,
        SUM(CASE WHEN e.status = 'removed' THEN 1 ELSE 0 END) AS removedCount,
        AVG(CASE
            WHEN e.status = 'served' AND e.ended_at >= e.joined_at
                THEN (e.ended_at - e.joined_at) / 60000.0
            ELSE NULL
        END) AS averageWaitMinutes
    FROM services s
    LEFT JOIN queues q ON q.service_id = s.id
    LEFT JOIN queue_entries e ON e.queue_id = q.queue_id
        AND (? IS NULL OR s.id = ?)
        AND (? IS NULL OR e.joined_at >= ?)
        AND (? IS NULL OR e.joined_at < ?)
    WHERE (? IS NULL OR s.id = ?)
    GROUP BY s.id
    ORDER BY s.name COLLATE NOCASE, s.id
`)

const selectService = db.prepare('SELECT id FROM services WHERE id = ?')

export function validateReportFilters(query) {
    const errors = {}
    const rawServiceId = query.serviceId ?? null
    const serviceId = typeof rawServiceId === 'string' ? rawServiceId.trim() || null : null
    const from = query.from ?? null
    const to = query.to ?? null
    if (rawServiceId !== null && typeof rawServiceId !== 'string') errors.serviceId = 'must be a string'
    const fromDate = parseDate(from, 'from', errors)
    const toDate = parseDate(to, 'to', errors)

    if (serviceId && !selectService.get(serviceId)) {
        errors.serviceId = 'must match an existing service'
    }
    if (fromDate && toDate && fromDate >= toDate) {
        errors.to = 'must be the same day as or later than from'
    }

    return {
        errors: Object.keys(errors).length ? errors : null,
        filters: {
            serviceId,
            from,
            to,
            fromMs: fromDate?.getTime() ?? null,
            toExclusiveMs: toDate ? toDate.getTime() + 24 * 60 * 60 * 1000 : null
        }
    }
}

function parseDate(value, field, errors) {
    if (value === null || value === undefined || value === '') return null
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        errors[field] = 'must be a date in YYYY-MM-DD format'
        return null
    }

    const date = new Date(`${value}T00:00:00.000Z`)
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        errors[field] = 'must be a valid calendar date'
        return null
    }
    return date
}

export function generateReport(filters) {
    const { serviceId, from, to, fromMs, toExclusiveMs } = filters
    const services = selectServices.all(serviceId, serviceId)
    const participation = selectParticipation.all(
        serviceId, serviceId,
        fromMs, fromMs,
        toExclusiveMs, toExclusiveMs
    )
    const serviceActivity = selectServiceActivity.all(
        serviceId, serviceId,
        fromMs, fromMs,
        toExclusiveMs, toExclusiveMs,
        serviceId, serviceId
    ).map(row => ({
        ...row,
        participationCount: Number(row.participationCount),
        waitingCount: Number(row.waitingCount),
        servedCount: Number(row.servedCount),
        leftCount: Number(row.leftCount),
        removedCount: Number(row.removedCount),
        averageWaitMinutes: row.averageWaitMinutes === null
            ? null
            : Number(Number(row.averageWaitMinutes).toFixed(2))
    }))

    const served = participation.filter(entry => entry.status === 'served' && entry.waitMinutes !== null)
    const summary = {
        customerCount: new Set(participation.map(entry => entry.userId)).size,
        participationCount: participation.length,
        usersServed: served.length,
        waitingCount: serviceActivity.reduce((total, service) => total + service.waitingCount, 0),
        averageWaitMinutes: served.length
            ? Number((served.reduce((total, entry) => total + entry.waitMinutes, 0) / served.length).toFixed(2))
            : null
    }

    return {
        generatedAt: new Date().toISOString(),
        filters: { serviceId, from, to },
        summary,
        services,
        serviceActivity,
        participation
    }
}

function csvCell(value) {
    let text = value === null || value === undefined ? '' : String(value)
    // Prevent spreadsheet formula execution for values originating in user/service data.
    if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
}

export function reportToCsv(report) {
    const columns = [
        ['Record type', 'recordType'],
        ['Report generated at (UTC)', 'generatedAt'],
        ['Filter from (UTC)', 'filterFrom'],
        ['Filter through (UTC)', 'filterTo'],
        ['Customer name', 'fullName'],
        ['Customer email', 'email'],
        ['Service', 'serviceName'],
        ['Service ID', 'serviceId'],
        ['Service description', 'description'],
        ['Estimated service minutes', 'estimatedServiceMinutes'],
        ['Priority', 'priority'],
        ['Status', 'status'],
        ['Joined at (UTC)', 'joinedAt'],
        ['Ended at (UTC)', 'endedAt'],
        ['Wait minutes (served entries)', 'waitMinutes'],
        ['Participation count', 'participationCount'],
        ['Currently waiting', 'waitingCount'],
        ['Users served', 'servedCount'],
        ['Users who left', 'leftCount'],
        ['Users removed', 'removedCount'],
        ['Average wait minutes', 'averageWaitMinutes']
    ]
    const metadata = {
        generatedAt: report.generatedAt,
        filterFrom: report.filters.from,
        filterTo: report.filters.to
    }
    const summaryRow = {
        ...metadata,
        recordType: 'overall_summary',
        participationCount: report.summary.participationCount,
        waitingCount: report.summary.waitingCount,
        servedCount: report.summary.usersServed,
        averageWaitMinutes: report.summary.averageWaitMinutes
    }
    const activityByService = new Map(report.serviceActivity.map(activity => [activity.serviceId, activity]))
    return [
        columns.map(([label]) => csvCell(label)).join(','),
        columns.map(([, key]) => csvCell(summaryRow[key])).join(','),
        ...report.services.map(service => {
            const activity = activityByService.get(service.id)
            const serviceRow = {
                ...metadata,
                recordType: 'service_summary',
                serviceName: service.name,
                serviceId: service.id,
                description: service.description,
                estimatedServiceMinutes: service.duration,
                priority: service.priority,
                ...activity
            }
            return columns.map(([, key]) => csvCell(serviceRow[key])).join(',')
        }),
        ...report.participation.map(entry => columns.map(([, key]) => csvCell({
            ...metadata,
            recordType: 'participation',
            ...entry
        }[key])).join(','))
    ].join('\r\n') + '\r\n'
}
