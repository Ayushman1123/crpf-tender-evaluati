import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { CheckCircle, XCircle, Warning, Download, Eye } from '@phosphor-icons/react'
import type { Criterion, BidderEvaluation } from '@/lib/types'

interface EvaluationReportProps {
  criteria: Criterion[]
  evaluations: BidderEvaluation[]
}

export function EvaluationReport({ criteria, evaluations }: EvaluationReportProps) {
  const eligibleCount = evaluations.filter(e => e.overall_verdict === 'ELIGIBLE').length
  const notEligibleCount = evaluations.filter(e => e.overall_verdict === 'NOT_ELIGIBLE').length
  const needsReviewCount = evaluations.filter(e => e.overall_verdict === 'NEEDS_REVIEW').length

  const getVerdictBadge = (verdict: string) => {
    switch (verdict) {
      case 'ELIGIBLE':
        return (
          <Badge className="bg-accent text-accent-foreground">
            <CheckCircle size={14} className="mr-1" weight="fill" />
            Eligible
          </Badge>
        )
      case 'NOT_ELIGIBLE':
        return (
          <Badge className="bg-destructive text-destructive-foreground">
            <XCircle size={14} className="mr-1" weight="fill" />
            Not Eligible
          </Badge>
        )
      case 'NEEDS_REVIEW':
        return (
          <Badge className="bg-warning text-warning-foreground">
            <Warning size={14} className="mr-1" weight="fill" />
            Needs Review
          </Badge>
        )
      default:
        return null
    }
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.7) return 'text-accent'
    if (confidence >= 0.5) return 'text-warning'
    return 'text-destructive'
  }

  const getCriterionName = (criterionId: string) => {
    const criterion = criteria.find(c => c.id === criterionId)
    return criterion?.criterion_text || criterionId
  }

  if (evaluations.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No evaluation results yet</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Evaluation Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Automated tender evaluation results with evidence trail
          </p>
        </div>
        <Button>
          <Download size={16} className="mr-2" />
          Export PDF
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-6">
          <div className="text-3xl font-bold font-mono">{evaluations.length}</div>
          <div className="text-sm text-muted-foreground mt-1">Total Bidders</div>
        </Card>
        <Card className="p-6 border-accent bg-accent/5">
          <div className="text-3xl font-bold font-mono text-accent">{eligibleCount}</div>
          <div className="text-sm text-muted-foreground mt-1">Eligible</div>
        </Card>
        <Card className="p-6 border-destructive bg-destructive/5">
          <div className="text-3xl font-bold font-mono text-destructive">{notEligibleCount}</div>
          <div className="text-sm text-muted-foreground mt-1">Not Eligible</div>
        </Card>
        <Card className="p-6 border-warning bg-warning/5">
          <div className="text-3xl font-bold font-mono text-warning">{needsReviewCount}</div>
          <div className="text-sm text-muted-foreground mt-1">Needs Review</div>
        </Card>
      </div>

      <Card>
        <Accordion type="multiple" className="w-full">
          {evaluations.map((evaluation, index) => (
            <AccordionItem key={evaluation.bidder_id} value={`bidder-${index}`}>
              <AccordionTrigger className="px-6 hover:bg-muted/50">
                <div className="flex items-center justify-between w-full pr-4">
                  <div className="flex items-center gap-4">
                    <span className="font-medium text-lg">{evaluation.bidder_name}</span>
                    {getVerdictBadge(evaluation.overall_verdict)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {evaluation.criterion_verdicts.filter(v => v.verdict === 'ELIGIBLE').length}/
                    {evaluation.criterion_verdicts.length} criteria met
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="font-semibold">Criterion</TableHead>
                      <TableHead className="font-semibold w-[140px]">Status</TableHead>
                      <TableHead className="font-semibold">Evidence</TableHead>
                      <TableHead className="font-semibold w-[100px]">Confidence</TableHead>
                      <TableHead className="font-semibold w-[80px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {evaluation.criterion_verdicts.map((verdict) => (
                      <TableRow key={verdict.criterion_id}>
                        <TableCell className="max-w-xs">
                          <div className="text-sm font-medium">{getCriterionName(verdict.criterion_id)}</div>
                          <div className="text-xs text-muted-foreground font-mono mt-1">
                            {verdict.criterion_id}
                          </div>
                        </TableCell>
                        <TableCell>
                          {getVerdictBadge(verdict.verdict)}
                        </TableCell>
                        <TableCell>
                          {verdict.evidence_ref ? (
                            <div className="text-sm">
                              <div className="font-medium">{verdict.evidence_ref.found_value}</div>
                              <div className="text-xs text-muted-foreground mt-1">
                                Source: {verdict.evidence_ref.source_document}
                                {verdict.evidence_ref.source_page > 0 && ` (Page ${verdict.evidence_ref.source_page})`}
                              </div>
                              {verdict.evidence_ref.notes && (
                                <div className="text-xs text-muted-foreground mt-1">
                                  {verdict.evidence_ref.notes}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">No evidence found</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <span className={`font-mono text-sm font-medium ${getConfidenceColor(verdict.confidence)}`}>
                                  {(verdict.confidence * 100).toFixed(0)}%
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="text-xs">{verdict.reason}</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm">
                            <Eye size={16} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>
    </div>
  )
}
