import express from 'express'
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js'
import { generateReport, reportToCsv, validateReportFilters } from '../data/reportData.js'

const router = express.Router()

router.use(requireAuth, requireAdmin)

function readFilters(req, res) {
    const { errors, filters } = validateReportFilters(req.query)
    if (errors) {
        res.status(400).json({ error: 'Invalid report filters', fields: errors })
        return null
    }
    return filters
}

// Admin report data: participation history, service activity, and wait statistics.
router.get('/', (req, res) => {
    const filters = readFilters(req, res)
    if (!filters) return
    return res.status(200).json({ report: generateReport(filters) })
})

// Spreadsheet-friendly export of the same filtered customer participation history.
router.get('/export.csv', (req, res) => {
    const filters = readFilters(req, res)
    if (!filters) return

    const report = generateReport(filters)
    const date = new Date().toISOString().slice(0, 10)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="queuesmart-report-${date}.csv"`)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).send(reportToCsv(report))
})

export default router
