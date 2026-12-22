// What the DermaLens research has measured so far, and the audit figures behind it.
import type { Localized } from '@/i18n/types'

export type Phase = {
  id: string
  tag: Localized<string>
  metric: Localized<string>
  title: Localized<string>
  points: Localized<string[]>
}

export const phases: Phase[] = [
  {
    id: 'v1',
    tag: { en: 'v1 · BSc thesis, done', ro: 'v1 · Licență, finalizată' },
    metric: { en: '73.5% accuracy', ro: '73,5% acuratețe' },
    title: {
      en: '60-run controlled CNN benchmark + Grad-CAM web app',
      ro: 'Studiu controlat cu 60 de rulări CNN + aplicație web Grad-CAM',
    },
    points: {
      en: [
        '4 CNN backbones × 3 training protocols × 5 progressive data tiers on ISIC 2019 (25,331 images)',
        'TFRecords optimization cut epoch time from 12 min to <2 min (GPU utilization 25% → >90%)',
        'Key diagnostic: Grad-CAM revealed models attending to black dermoscope borders, hair, and rulers',
      ],
      ro: [
        '4 arhitecturi CNN × 3 protocoale × 5 niveluri de date pe ISIC 2019 (25.331 imagini)',
        'Optimizarea TFRecords a redus epoca de la 12 min la <2 min (GPU 25% → >90%)',
        'Diagnostic cheie: Grad-CAM a arătat modelele privind la rame negre, păr și rigle',
      ],
    },
  },
  {
    id: 'v2-seg',
    tag: { en: 'v2 · Segmentation, done', ro: 'v2 · Segmentare, finalizată' },
    metric: { en: '0.904 IoU', ro: '0,904 IoU' },
    title: {
      en: 'Leakage-free 3-network segmentation ensemble with TTA',
      ro: 'Ansamblu de segmentare din 3 rețele cu TTA, fără data leakage',
    },
    points: {
      en: [
        'Merged 29 cross-lesion-ID near-duplicate pairs (dHash + NCC ≥ 0.96) before splitting',
        'U-Net/ResNet34 + SegFormer-B2 + DeepLabV3+/ResNet50 (3×4 TTA): 0.904 internal IoU & 0.777 native ISIC 2018 thr-Jaccard',
        'Reduced external mask failure rate from 44.1% (Otsu floor) down to 8.2% with paired Wilcoxon verification',
      ],
      ro: [
        '29 perechi duplicate cross-lesion unite (dHash + NCC ≥ 0,96) înainte de split',
        'U-Net/ResNet34 + SegFormer-B2 + DeepLabV3+/ResNet50 (3×4 TTA): 0,904 IoU intern și 0,777 thr-Jaccard nativ ISIC 2018',
        'Rata de eșec redusă de la 44,1% (Otsu) la 8,2%, validată statistic cu testul pereche Wilcoxon',
      ],
    },
  },
  {
    id: 'v2-cls',
    tag: { en: 'v2 · Classification, in progress', ro: 'v2 · Clasificare, în lucru' },
    metric: { en: 'target ≥ 85%', ro: 'țintă ≥ 85%' },
    title: {
      en: 'Mask-guided Vision Transformers, metadata fusion & distillation',
      ro: 'Vision Transformers ghidate de măști, metadate & distilare',
    },
    points: {
      en: [
        'Mask-guided cropping (+20–30% context) at 384–448 px to remove borders and shrink the HAM → BCN domain gap',
        'Ensemble diversity: ConvNeXt + Swin / DINOv2 / EVA-02 + clinical metadata branch (age, sex, anatomical site)',
        'Thesis contributions: mask-guided Curriculum by Masking (CBM), LeRaC, and distilling into one fast serving model',
      ],
      ro: [
        'Crop ghidat de pseudo-măști (+20–30% context) la 384–448 px pentru a elimina ramele și diferența de domeniu HAM → BCN',
        'Diversitate de ansamblu: ConvNeXt + Swin / DINOv2 / EVA-02 + metadate clinice (vârstă, sex, zonă anatomică)',
        'Contribuții de disertație: Curriculum by Masking (CBM) ghidat de mască, LeRaC și distilare într-un singur model rapid',
      ],
    },
  },
]

export const figures = [
  {
    id: 'multi',
    label: { en: 'Multi-component masks', ro: 'Măști multi-component' },
    src: '/projects/dermalens/mask-check.png',
    alt: { en: 'Twelve images flagged as having a lesion in several parts, each with its mask in red', ro: 'Douăsprezece imagini marcate ca având leziunea din mai multe părți, fiecare cu masca în roșu' },
  },
  {
    id: 'light',
    label: { en: 'Low-contrast lesions', ro: 'Leziuni contrast scăzut' },
    src: '/projects/dermalens/mask-check-light.png',
    alt: { en: 'Twelve light, low-contrast lesions, each with its mask in red', ro: 'Douăsprezece leziuni deschise la culoare, cu contrast scăzut, fiecare cu masca în roșu' },
  },
  {
    id: 'dist',
    label: { en: 'Dataset distributions', ro: 'Distribuții dataset' },
    src: '/projects/dermalens/mask-stats.png',
    alt: { en: 'The 10,015 HAM10000 masks: share of the image covered, contrast with the skin around, number of separate parts', ro: 'Cele 10.015 măști HAM10000: cât din imagine acoperă, contrastul cu pielea din jur, numărul de părți separate' },
  },
]
