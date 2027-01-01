"""Student attribution supplied by module handovers; never infer missing identities.

Add approved biography text and a local static portrait path when supplied.
Partial source names remain partial until the student confirms their full name.
"""
import json
from pathlib import Path

from .student_biographies import ADJEI_DESMOND_USINKOBO_KWASI, AZIZ_ALLOTEY, EDWARD_SELORM_AKORTSU

MODULE_STUDENTS = {
    "core:yankson": {"name": "Emmanuel Yankson Sackey", "show_bio": False, "portrait": "images/students/emmanuel-yankson-sackey.png"},
    "core:ect": {
        "name": "David Kweku Amachie",
        "portrait": "images/students/david-kweku-amachie.png",
        "bio": (
            "David Kweku Amachie is a results-driven Ghanaian Engineer with extensive academic training and multi-sectoral practical experience in Automobile, Mechanical and Materials Engineering.\n\n"
            "He holds a Master’s Degree in Automobile Engineering, a Bachelor’s Degree in Mechanical Engineering, a Higher National Diploma (HND) in Mechanical Engineering (Plant Option), and Motor Vehicle Engineering (MVM) Part I & II. Complementing his academic background are professional certifications obtained from recognized engineering and technical institutions in automotive diagnostics, plant maintenance, occupational health and safety, and quality assurance, which have broadened his technical competence and professional outlook.\n\n"
            "Mr. Amachie possesses a diverse professional background. He started his career at Sked Centre One Complex, where he acquired foundational skills in workshop management and vehicle servicing. He further honed his expertise at Superfix Motors, specializing in vehicle troubleshooting, repairs and maintenance operations.\n\n"
            "He subsequently worked at Advance Auto Company, where he gained valuable exposure to modern vehicle technologies, advanced diagnostic systems and after-sales technical support.\n\n"
            "Currently, he works as a Scientific Officer at the Ghana Standards Authority (GSA) in the Materials Laboratory. In this capacity, he is responsible for Quality Evaluation and conformity assessment of a wide range of products, with specialized focus on Glass and Metal products. His duties include laboratory testing, quality inspection, analysis of test results, ensuring compliance with Ghanaian Standards, and providing technical support for standards development and product certification.\n\n"
            "Through his combined experience in the automotive workshop, industry and regulatory laboratory, he has developed strong competencies in automotive engineering, plant maintenance, materials testing, quality evaluation, fault diagnosis, technical documentation and standards compliance.\n\n"
            "David is passionate about engineering innovation, sustainable automotive technologies, materials quality and industrial advancement. He is committed to continuous learning and aims to leverage his expertise to contribute to quality infrastructure development, automotive engineering excellence and technological innovation in Ghana and beyond."
        ),
    },
    "core:edward": EDWARD_SELORM_AKORTSU,
    "core:p2_hybrid": {"name": "Lawrence Andoh", "portrait": "images/students/lawrence-andoh.jpg", "bio": "Lawrence Andoh, Master of Automotive Engineering researcher at Accra Technical University specializing in hybrid electric powertrain modeling and battery energy management. Focuses on optimizing energy consumption, torque-split dynamics, and battery storage efficiency across varying load profiles in full parallel hybrid architectures."},
    "core:micro_hybrid": {"name": "Abass Moro"},
    "core:bless": {"name": "Bless Atisu"},
    "core:battery_energy": {"name": "Benard Kwao Esegbe", "portrait": "images/students/benard-kwao-esegbe.png"},
    "core:series_parallel": ADJEI_DESMOND_USINKOBO_KWASI,
    "core:engine_live_data": {"name": "Kofi Frempong"},
    "core:fuel_delivery": AZIZ_ALLOTEY,
    "core:brakelab": {"name": "Ebenezer Wilson", "portrait": "images/students/ebenezer-wilson.png", "bio": 'Ebenezer Wilson is a versatile automotive and mechanical engineering professional with a diverse background in vehicle maintenance, plant operation, driving, data entry, real estate, military intelligence, and military service. He began his career as a mechanic with Hajime Shokai before progressing into plant operation. He subsequently gained experience with Najafs Rentals and Adom Estate, as well as working as a Data Entry Clerk with JH Micro Finance. He later joined the Ghana Armed Forces as an Infantry Soldier, choosing vehicle maintenance and driving as his trades while also developing expertise in military intelligence.\n\nHis diverse professional experience has equipped him with practical technical skills, operational competence, analytical thinking, discipline, adaptability, and a strong sense of responsibility.\n\nHis professional interests include automotive and mechanical engineering, vehicle maintenance and diagnostics, fleet management, plant operations, military intelligence, and engineering innovation. He is committed to continuous professional development, effective leadership, problem-solving, and applying his technical and analytical expertise to improve operational efficiency and organisational performance.'},
    "core:wheel_slip": {
        "name": "Abubakar Sadiq Ibrahim",
        "bio": (
            "Abubakar Sadiq Ibrahim is a Ghanaian engineering graduate with a strong academic background in Automobile and Mechanical Engineering and a keen interest in advancing his knowledge and expertise in the automotive industry.\n\n"
            "He holds a Bachelor of Technology (BTech) degree in Automobile Engineering and a Higher National Diploma (HND) in Mechanical Engineering, both from Accra Technical University, Ghana. His academic journey has provided him with a solid foundation in automotive systems, mechanical principles, vehicle maintenance, diagnostics, and engineering technology.\n\n"
            "Beyond his academic qualifications, Abubakar has acquired valuable practical experience in automobile maintenance, vehicle inspection, troubleshooting, repairs, and industrial equipment maintenance. Through his professional experience with the Ghana Standards Authority, he has developed practical skills in vehicle servicing, fault diagnosis, maintenance procedures, and technical record management.\n\n"
            "He also gained six months of experience in the Asset Maintenance Department at Meridian Port Services (MPS), where he worked in Rolling Stock Maintenance, handling equipment such as reach stackers, empty handlers, and forklifts. This experience strengthened his understanding of heavy equipment maintenance, mechanical systems, workplace safety, and industrial maintenance operations. He also completed the Lean Onboarding Programme at Meridian Port Services and received a certificate in recognition of his participation.\n\n"
            "Furthermore, his professional training at West African Vehicles Academy (WAVA), where he obtained certificates in Service Advisory and Automotive Air Conditioning Systems, has contributed to his technical and professional development.\n\n"
            "Abubakar is passionate about continuous learning, engineering innovation, automotive technology, and the development of efficient and sustainable vehicle systems. He is particularly interested in deepening his knowledge of advanced automotive engineering, vehicle diagnostics, maintenance technologies, and emerging developments in the automotive sector.\n\n"
            "His ambition to pursue a Master’s degree in Automobile Engineering is driven by his desire to acquire advanced technical knowledge, strengthen his research and problem-solving abilities, and develop the expertise required to contribute to technological advancement and innovation in the automotive industry.\n\n"
            "He considers postgraduate education an important step towards achieving his long-term professional goals of becoming a highly skilled engineering professional and contributing meaningfully to the development of the automobile engineering sector in Ghana and beyond."
        ),
    },
    "core:steering_response": {
        "name": "David Adadzi",
        "portrait": "images/students/david-adadzi.png",
        "bio": "\n\n".join((
            "David Adadzi is a Ghanaian automotive engineering and transport management professional with over 20 years of experience in fleet management, vehicle maintenance, transport operations and road safety.",
            "He holds a BTech in Automobile Engineering and an HND in Mechanical Engineering from Accra Technical University, where he is currently pursuing an MTech in Automotive Engineering.",
            "As Head of Transport at Agate Mabot Co. Ltd., he oversees fleet operations, maintenance planning, budgeting and personnel management. He previously served as Transport Officer at Metro TV, earning the Overall Best Worker Award in 2010.",
            "His professional interests include vehicle reliability, fleet optimisation, automotive innovation and sustainable transport management.",
        )),
    },
    "core:engine_generator": json.loads((Path(__file__).resolve().parents[2] / 'static/js/engine-generator/project.json').read_text()),
}


def student_profile(route, module_name):
    source = MODULE_STUDENTS.get(route, {})
    return {
        "name": source.get("name", "Student name to be confirmed"),
        "index_number": source.get("index_number", ""),
        "name_note": source.get("name_note", ""),
        "bio": source.get("bio", "A short student biography will be added here once provided."),
        "portrait": source.get("portrait", ""),
        "show_bio": source.get("show_bio", True),
        "show_portrait": source.get("show_portrait", True),
        "module_name": module_name,
    }
