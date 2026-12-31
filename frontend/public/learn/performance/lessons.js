// Original educational scenarios; stable lesson IDs.
const extraLab = {
  "key": "vitalPerformanceScience.v1",
  "models": [
    {
      "id": 1,
      "group": "Exercise physiology",
      "title": "VO₂ max and Zone 2",
      "meaning": "VO₂ max is the maximum rate of oxygen uptake during strenuous exercise, often expressed relative to body mass. Zone 2 refers to a lower-intensity aerobic training region, but boundaries depend on the measurement and zone system. Neither a watch estimate nor one pace defines it universally.",
      "scenario": "Two watches give different aerobic zone estimates.",
      "correct": "Compare the device methods and treat estimates as approximate.",
      "incorrect": "Treat a single watch zone as a medical or performance verdict.",
      "why": "Different methods and day-to-day conditions can produce different estimates.",
      "limits": "This explains physiology, not a personal training prescription. Symptoms or medical concerns require professional assessment.",
      "exercise": "Compare two published zone definitions and note their assumptions; diagram the relationship between oxygen use and intensity.",
      "steps": [
        "Increase demand",
        "Transport oxygen",
        "Measure response",
        "Interpret"
      ],
      "prompt": "Guide me through this educational exercise on VO₂ max and Zone 2. Compare two published zone definitions and note their assumptions; diagram the relationship between oxygen use and intensity. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Rigid interpretation can misclassify effort."
    },
    {
      "id": 2,
      "group": "Exercise physiology",
      "title": "Running economy, cadence and lactate threshold",
      "meaning": "Running economy describes oxygen or energy cost at a given submaximal speed. Cadence is step frequency; lactate threshold is an exercise-intensity concept with several measurement definitions. Each describes a distinct aspect of running performance.",
      "scenario": "A runner assumes a higher cadence is always more economical.",
      "correct": "Compare pace, effort and individual movement context without assuming one cadence target.",
      "incorrect": "Force everyone to use the same cadence.",
      "why": "Economy depends on interacting biomechanical and physiological factors.",
      "limits": "Threshold estimates and watch metrics are imperfect; training choices require individual context.",
      "exercise": "Using hypothetical data, compare two runners at the same speed with different oxygen costs; explain what cadence alone cannot tell you.",
      "steps": [
        "Hold speed",
        "Compare energy cost",
        "Observe cadence",
        "Interpret threshold"
      ],
      "prompt": "Guide me through this educational exercise on Running economy, cadence and lactate threshold. Using hypothetical data, compare two runners at the same speed with different oxygen costs; explain what cadence alone cannot tell you. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "A universal cadence rule ignores individual variation."
    },
    {
      "id": 3,
      "group": "Strength & adaptation",
      "title": "Mechanical tension and hypertrophy",
      "meaning": "Muscle hypertrophy is an increase in muscle size over time. Mechanical loading stimulates adaptation through cellular pathways; training volume, effort, recovery, nutrition and individual variability influence outcomes. Muscle soreness is not a direct measure of growth.",
      "scenario": "Two hypothetical resistance sessions create different soreness levels.",
      "correct": "Assess progression and recovery over time, not soreness alone.",
      "incorrect": "Equate more soreness or pain with more muscle growth.",
      "why": "Adaptation is better understood through repeated stimulus and recovery than a single sensation.",
      "limits": "Pain is not an indicator to train through; educational information is not medical advice.",
      "exercise": "Draw a stimulus-recovery-adaptation timeline and identify three factors that could change it.",
      "steps": [
        "Apply load",
        "Signal adaptation",
        "Recover",
        "Observe change"
      ],
      "prompt": "Guide me through this educational exercise on Mechanical tension and hypertrophy. Draw a stimulus-recovery-adaptation timeline and identify three factors that could change it. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Chasing soreness may increase fatigue without improving adaptation.",
      "source": "https://www.sciencedirect.com/science/article/pii/S2095254623000601"
    },
    {
      "id": 4,
      "group": "Strength & adaptation",
      "title": "Progressive overload and periodisation",
      "meaning": "Progressive overload means adjusting training demand as capacity changes; progression can involve load, repetitions, skill or other variables. Periodisation organizes training across phases to manage competing performance and recovery demands.",
      "scenario": "A hypothetical training log shows rising fatigue and declining performance.",
      "correct": "Review the trend and adjust future demand to match capacity.",
      "incorrect": "Increase every training variable regardless of performance.",
      "why": "Managing stimulus and fatigue helps align training with a goal.",
      "limits": "This is a framework, not an individualized plan; no schedule fits everyone.",
      "exercise": "Compare two imaginary schedules: uncontrolled increases and phased demand; label likely trade-offs without prescribing loads.",
      "steps": [
        "Establish baseline",
        "Change demand",
        "Monitor fatigue",
        "Plan phase"
      ],
      "prompt": "Guide me through this educational exercise on Progressive overload and periodisation. Compare two imaginary schedules: uncontrolled increases and phased demand; label likely trade-offs without prescribing loads. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Automatic increases can exceed recovery capacity.",
      "source": "https://www.sciencedirect.com/science/article/pii/S2095254623000601"
    },
    {
      "id": 5,
      "group": "Nutrition science",
      "title": "Muscle protein synthesis and leucine",
      "meaning": "Muscle protein synthesis builds muscle proteins, while breakdown removes them. Amino acids including leucine participate in signaling and substrate supply; dose-response varies with context, age, activity and meal composition. A single threshold is not a universal dietary target.",
      "scenario": "A social post claims one precise leucine amount guarantees muscle growth.",
      "correct": "Treat the claim as context-dependent and look at overall evidence.",
      "incorrect": "Assume any fixed threshold guarantees growth for everyone.",
      "why": "Muscle adaptation reflects multiple processes over time, not a magic number.",
      "limits": "This is general biology, not individualized nutrition advice or supplement guidance.",
      "exercise": "Sketch protein synthesis and breakdown as two flows; explain why a short-term measurement differs from long-term growth.",
      "steps": [
        "Consume nutrients",
        "Digest amino acids",
        "Signal synthesis",
        "Observe turnover"
      ],
      "prompt": "Guide me through this educational exercise on Muscle protein synthesis and leucine. Sketch protein synthesis and breakdown as two flows; explain why a short-term measurement differs from long-term growth. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "A fixed-number claim can misrepresent physiology."
    },
    {
      "id": 6,
      "group": "Endocrine & sleep",
      "title": "Endogenous testosterone regulation",
      "meaning": "Testosterone production is regulated partly by the hypothalamic-pituitary-gonadal axis through hormone signaling and feedback. Levels vary with time of day, age, health and other factors; a single fluctuation is not a diagnosis or proof of muscle growth.",
      "scenario": "Someone claims a brief workout hormone spike proves lasting testosterone improvement.",
      "correct": "Distinguish transient changes from sustained clinically interpreted measurements.",
      "incorrect": "Assume a single spike shows lasting hormonal change.",
      "why": "Feedback regulation and biological variation complicate simplistic interpretations.",
      "limits": "Do not self-diagnose or use hormone products based on a lesson; medical interpretation requires a clinician.",
      "exercise": "Draw the hypothalamus, pituitary and gonads as a feedback loop and label where a transient change differs from baseline.",
      "steps": [
        "Hypothalamic signal",
        "Pituitary signal",
        "Hormone production",
        "Feedback"
      ],
      "prompt": "Guide me through this educational exercise on Endogenous testosterone regulation. Draw the hypothalamus, pituitary and gonads as a feedback loop and label where a transient change differs from baseline. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Overinterpreting a spike may encourage unsafe interventions.",
      "source": "https://www.ncbi.nlm.nih.gov/books/NBK526128/"
    },
    {
      "id": 7,
      "group": "Endocrine & sleep",
      "title": "Melatonin and circadian light anchors",
      "meaning": "Melatonin is a hormone involved in signaling biological night. Light exposure influences the circadian timing system and its melatonin pattern, depending on timing, intensity and individual conditions. Circadian rhythms affect sleep timing as well as other biological functions.",
      "scenario": "A learner assumes melatonin is merely a sedative.",
      "correct": "Distinguish circadian timing signals from sleep pressure and medication effects.",
      "incorrect": "Assume a supplement automatically fixes every sleep difficulty.",
      "why": "Understanding timing and light explains why sleep regulation has multiple components.",
      "limits": "Do not infer supplement doses or manage persistent sleep symptoms from this lesson.",
      "exercise": "Draw a hypothetical 24-hour timeline of light, darkness and biological-night signaling; note individual variation.",
      "steps": [
        "Receive light cue",
        "Adjust clock",
        "Signal night",
        "Observe rhythm"
      ],
      "prompt": "Guide me through this educational exercise on Melatonin and circadian light anchors. Draw a hypothetical 24-hour timeline of light, darkness and biological-night signaling; note individual variation. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Oversimplification may obscure underlying sleep problems."
    },
    {
      "id": 8,
      "group": "Endocrine & sleep",
      "title": "Sleep architecture and growth hormone",
      "meaning": "Sleep cycles include non-REM and REM stages; slow-wave sleep is associated with important physiological processes. Growth hormone secretion is pulsatile and often linked to early-night slow-wave sleep, but the relationship varies and cannot be measured reliably from a consumer sleep-stage graph alone.",
      "scenario": "A wearable reports less deep sleep than yesterday.",
      "correct": "Interpret the estimate cautiously and distinguish sleep stages from hormone measurements.",
      "incorrect": "Use the wearable graph to diagnose growth hormone deficiency.",
      "why": "Sleep staging and hormone assessment are different measurements.",
      "limits": "Consumer estimates are not clinical diagnostic tools; persistent concerns warrant professional evaluation.",
      "exercise": "Diagram a typical schematic sleep cycle, mark slow-wave and REM stages, and note why actual nights vary.",
      "steps": [
        "Enter sleep",
        "Cycle stages",
        "Observe pulses",
        "Interpret limitations"
      ],
      "prompt": "Guide me through this educational exercise on Sleep architecture and growth hormone. Diagram a typical schematic sleep cycle, mark slow-wave and REM stages, and note why actual nights vary. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "A consumer graph may create unjustified health conclusions.",
      "source": "https://www.ncbi.nlm.nih.gov/books/NBK279116/"
    },
    {
      "id": 9,
      "group": "Recovery & hydration",
      "title": "Heart rate variability and central fatigue",
      "meaning": "Heart rate variability describes variation between successive heartbeat intervals and can reflect autonomic regulation under specific conditions. Central fatigue refers to nervous-system contributions to reduced ability to activate muscle during demanding exercise. HRV is not a direct measurement of central fatigue.",
      "scenario": "A wearable reports a lower HRV reading after travel.",
      "correct": "Consider measurement conditions and trends rather than diagnosing central fatigue.",
      "incorrect": "Use one HRV score as conclusive evidence of nervous-system damage.",
      "why": "HRV has many influences and cannot isolate a single fatigue mechanism.",
      "limits": "Do not use HRV to diagnose illness or override symptoms; seek medical assessment when appropriate.",
      "exercise": "Compare a fictional week of readings and annotate measurement conditions, sleep and stress as possible influences.",
      "steps": [
        "Measure intervals",
        "Consider context",
        "Compare trend",
        "Avoid diagnosis"
      ],
      "prompt": "Guide me through this educational exercise on Heart rate variability and central fatigue. Compare a fictional week of readings and annotate measurement conditions, sleep and stress as possible influences. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Single readings can be misleading.",
      "source": "https://www.jacc.org/doi/full/10.1016/j.jacc.2023.04.054"
    },
    {
      "id": 10,
      "group": "Recovery & hydration",
      "title": "Electrolytes, glycogen and hydration",
      "meaning": "Electrolytes are charged minerals involved in fluid balance and nerve and muscle function. Glycogen stores carbohydrate in muscle and liver, with associated water; exercise and environmental conditions can affect fluid and fuel use. Hydration needs differ substantially.",
      "scenario": "A learner sees a change in weight after an exercise session.",
      "correct": "Recognize that fluid and glycogen shifts can affect short-term measurements.",
      "incorrect": "Interpret every immediate weight change as fat loss or muscle gain.",
      "why": "Short-term body mass changes can reflect multiple physiological processes.",
      "limits": "This is not a fluid, salt or carbohydrate prescription; excessive fluid or electrolyte intake can be harmful.",
      "exercise": "Draw a conceptual map of sweat, fluid balance, glycogen and energy use; label which measurements cannot isolate each factor.",
      "steps": [
        "Exercise demand",
        "Use stored energy",
        "Exchange fluid",
        "Interpret"
      ],
      "prompt": "Guide me through this educational exercise on Electrolytes, glycogen and hydration. Draw a conceptual map of sweat, fluid balance, glycogen and energy use; label which measurements cannot isolate each factor. Ask one question at a time and distinguish evidence from assumptions. Do not make medical or financial recommendations.",
      "risk": "Confusing fluid shifts with tissue changes can mislead.",
      "source": "https://link.springer.com/article/10.1007/s40279-025-02213-6"
    }
  ],
  "links": [
    {
      "term": "VO₂ max and Zone 2",
      "title": "VO₂ max and Zone 2",
      "url": "#lesson-1"
    },
    {
      "term": "Running economy, cadence and lactate threshold",
      "title": "Running economy, cadence and lactate threshold",
      "url": "#lesson-2"
    },
    {
      "term": "Mechanical tension and hypertrophy",
      "title": "Mechanical tension and hypertrophy",
      "url": "#lesson-3"
    },
    {
      "term": "Progressive overload and periodisation",
      "title": "Progressive overload and periodisation",
      "url": "#lesson-4"
    },
    {
      "term": "Muscle protein synthesis and leucine",
      "title": "Muscle protein synthesis and leucine",
      "url": "#lesson-5"
    },
    {
      "term": "Endogenous testosterone regulation",
      "title": "Endogenous testosterone regulation",
      "url": "#lesson-6"
    },
    {
      "term": "Melatonin and circadian light anchors",
      "title": "Melatonin and circadian light anchors",
      "url": "#lesson-7"
    },
    {
      "term": "Sleep architecture and growth hormone",
      "title": "Sleep architecture and growth hormone",
      "url": "#lesson-8"
    },
    {
      "term": "Heart rate variability and central fatigue",
      "title": "Heart rate variability and central fatigue",
      "url": "#lesson-9"
    },
    {
      "term": "Electrolytes, glycogen and hydration",
      "title": "Electrolytes, glycogen and hydration",
      "url": "#lesson-10"
    },
    {
      "term": "Deload weeks and burnout prevention",
      "title": "Deload weeks and burnout prevention",
      "url": "https://mental-models-academy.vercel.app/courses/wealth-strategy/index.html#lesson-3"
    },
    {
      "term": "Nutrition and wellness journal",
      "title": "Nutrition and wellness journal",
      "url": "https://vital-plum.vercel.app/#/wellness"
    },
    {
      "term": "Training plan and periodisation",
      "title": "Training plan and periodisation",
      "url": "https://vital-plum.vercel.app/#/plan"
    }
  ]
};
const canonicalLessons = {};
if(typeof module!=='undefined')module.exports=extraLab;
