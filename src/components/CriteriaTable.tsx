import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Criterion } from '@/lib/types'

interface CriteriaTableProps {
  criteria: Criterion[]
}

const TYPE_COLORS = {
  financial: 'bg-blue-100 text-blue-900',
  technical: 'bg-purple-100 text-purple-900',
  compliance: 'bg-green-100 text-green-900',
  document: 'bg-orange-100 text-orange-900'
}

export function CriteriaTable({ criteria }: CriteriaTableProps) {
  if (criteria.length === 0) {
    return null
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-semibold">Extracted Criteria</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {criteria.length} criteria extracted from tender document
        </p>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="font-semibold w-[100px]">ID</TableHead>
              <TableHead className="font-semibold w-[120px]">Type</TableHead>
              <TableHead className="font-semibold w-[100px]">Mandatory</TableHead>
              <TableHead className="font-semibold">Description</TableHead>
              <TableHead className="font-semibold w-[150px]">Threshold</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {criteria.map((criterion) => (
              <TableRow key={criterion.id}>
                <TableCell className="font-mono text-xs">{criterion.id}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={TYPE_COLORS[criterion.type]}>
                    {criterion.type}
                  </Badge>
                </TableCell>
                <TableCell>
                  {criterion.mandatory ? (
                    <Badge className="bg-destructive/10 text-destructive border-destructive">
                      Required
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-muted">
                      Optional
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="max-w-md">
                  <div className="text-sm">{criterion.criterion_text}</div>
                  {criterion.notes && (
                    <div className="text-xs text-muted-foreground mt-1">{criterion.notes}</div>
                  )}
                </TableCell>
                <TableCell>
                  {criterion.threshold !== null && (
                    <span className="font-mono text-sm">
                      ≥ {criterion.threshold} {criterion.unit}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
