import { sectionIsComplete, ticketTypeIsComplete, vipPackageIsComplete } from '@/domain/draftDetails'
import { publishRows, type PublishFacts, type PublishRowId } from '@/domain/publishReadiness'
import {
  sectionsFromFields,
  sectionsHaveEntries,
  ticketTypesFromFields,
  vipPackagesFromFields,
  vipPackagesHaveEntries,
  type EditorFields,
} from './editorFields'

/**
 * The Publish step's checklist from the form AS TYPED (§3.8, §12.129 item 4).
 * The rules are `publishRows`, shared with the publish command.
 */
export function publishFactsFromFields(f: EditorFields): PublishFacts {
  const sections = sectionsFromFields(f)
  const vips = vipPackagesFromFields(f)
  const typedSections = f.sections.filter((s) => sectionsHaveEntries([s]))
  const typedVips = f.vipPackages.filter((v) => vipPackagesHaveEntries([v]))
  const completeSections = sections.filter(sectionIsComplete).length
  const completeVips = vips.filter(vipPackageIsComplete).length
  // An entry that was started (anything typed) but is not complete. Blank
  // rows are not entries; they are left out of the page and of this count.
  const unfinished =
    typedSections.length - sectionsFromFields({ ...f, sections: typedSections }).filter(sectionIsComplete).length +
    typedVips.length - vipPackagesFromFields({ ...f, vipPackages: typedVips }).filter(vipPackageIsComplete).length
  return {
    title: f.title,
    hasDate: /^\d{4}-\d{2}-\d{2}$/.test(f.date.trim()),
    hasStartTime: /^\d{2}:\d{2}$/.test(f.start.trim()),
    ticketsOn: f.ticketsOn,
    ticketsFree: f.ticketsFree,
    completeTicketTypes: ticketTypesFromFields(f).filter(ticketTypeIsComplete).length,
    sectionsOn: f.sectionsOn,
    completeSectionEntries: completeSections + completeVips,
    unfinishedSectionEntries: unfinished,
  }
}

export function checklistFor(f: EditorFields): PublishRowId[] {
  return publishRows(publishFactsFromFields(f))
}
