TEMPLATES = {
    "saas": "templates/saas_proposal.html",
    "consulting": "templates/consulting_proposal.html"
}

def get_template(type):
    return TEMPLATES.get(type)
